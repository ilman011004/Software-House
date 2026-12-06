import { withTransaction, query } from '../../config/db.js';
import { env } from '../../config/env.js';
import { mapMidtransStatusToInvoiceStatus, verifyMidtransSignature } from '../../utils/midtrans.js';
import { generateReceiptPdf } from '../../utils/pdfGenerator.js';
import { formatDateID, formatIDR } from '../../utils/formatters.js';
import { buildProjectPaymentPlan } from '../../utils/paymentSchedule.js';
import { logger } from '../../utils/logger.js';
import { notifyUser } from '../notifications/service.js';
import { recordAuditLog } from '../../middleware/audit.js';
import { lockProjectWorkflow, recalculateProjectState } from '../projects/workflow.js';

/**
 * F-12: Pemroses Webhook Midtrans yang memenuhi seluruh kriteria penerimaan:
 * 1. Verifikasi tanda tangan SHA-512 — tanda tangan tidak valid ditolak (401) dan dicatat di DB & log.
 * 2. Idempotensi — notifikasi duplikat tidak membuat pembayaran ganda atau memproses ulang invoice lunas.
 * 3. Invoice kedaluwarsa tidak dapat dibayar — ditolak/dicatat dan admin bisa menerbitkan ulang.
 * 4. Setelah lunas: status invoice otomatis 'lunas', bukti bayar PDF diterbitkan, proyek mulai berjalan jika DP, komisi referral 10% siap dibayar jika pelunasan.
 */
export async function processMidtransWebhook(payload, { req = null, serverKeyOverride = undefined } = {}) {
  const {
    order_id: orderId,
    transaction_id: transactionId = 'unknown',
    transaction_status: transactionStatus,
    fraud_status: fraudStatus = null,
    payment_type: paymentType = null,
    gross_amount: grossAmountRaw,
    status_code: statusCode,
  } = payload || {};

  if (!orderId || !transactionStatus) {
    return { ok: false, httpStatus: 400, error: 'Payload webhook Midtrans tidak lengkap.' };
  }

  const signatureValid = verifyMidtransSignature(payload, serverKeyOverride);
  const grossAmount = Math.round(Number(grossAmountRaw || 0));

  // 1. Reject invalid signature and log it immediately (Criteria #2)
  if (!signatureValid) {
    const invalidKey = `INVALID:${orderId}:${transactionId}:${Date.now()}`;
    try {
      await query(
        `INSERT INTO payment_transactions (order_id, transaction_id, idempotency_key, gross_amount, payment_type, transaction_status, fraud_status, signature_valid, raw_payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE,$8)`,
        [orderId, transactionId, invalidKey, grossAmount, paymentType, transactionStatus, fraudStatus, JSON.stringify(payload)]
      );
      await recordAuditLog({
        action: 'payment.webhook_invalid_signature',
        entityType: 'invoice',
        entityId: orderId,
        req,
        details: { orderId, statusCode, transactionStatus },
      });
    } catch (err) {
      logger.error('Error recording invalid webhook signature', { error: err.message });
    }

    await logger.alertPaymentFailure('Webhook Midtrans ditolak: tanda tangan tidak valid', {
      orderId,
      transactionId,
      ip: req?.ip,
    });
    return { ok: false, httpStatus: 401, error: 'Tanda tangan webhook Midtrans tidak valid.' };
  }

  const idempotencyKey = `${orderId}:${transactionId}:${transactionStatus}`;
  const mappedStatus = mapMidtransStatusToInvoiceStatus(transactionStatus, fraudStatus);

  const txResult = await withTransaction(async (client) => {
    // 2. Idempotency check (Criteria #3)
    const existingTx = await client.query(
      'SELECT id FROM payment_transactions WHERE idempotency_key = $1',
      [idempotencyKey]
    );
    if (existingTx.rows.length > 0) {
      return { duplicate: true, message: 'Notifikasi duplikat diabaikan (idempotent).' };
    }

    const invoiceLookupRes = await client.query('SELECT project_id FROM invoices WHERE order_id = $1', [orderId]);
    if (!invoiceLookupRes.rows[0]) {
      await client.query(
        `INSERT INTO payment_transactions (order_id, transaction_id, idempotency_key, gross_amount, payment_type, transaction_status, fraud_status, signature_valid, raw_payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8)`,
        [orderId, transactionId, idempotencyKey, grossAmount, paymentType, transactionStatus, fraudStatus, JSON.stringify(payload)]
      );
      return { notFound: true };
    }

    const initialProjectId = invoiceLookupRes.rows[0].project_id;
    if (initialProjectId) {
      const lockedProject = await lockProjectWorkflow(client, initialProjectId);
      if (!lockedProject) {
        const err = new Error('Invoice terhubung ke proyek yang tidak ditemukan.');
        err.statusCode = 409;
        throw err;
      }
    }

    // Lock project before invoice so webhook and cancellation use the same lock order.
    const invRes = await client.query(
      `SELECT i.*, u.name AS client_name, u.email AS client_email, u.phone AS client_phone, u.company_name AS client_company
       FROM invoices i
       JOIN users u ON u.id = i.client_id
       WHERE i.order_id = $1 FOR UPDATE`,
      [orderId]
    );
    const invoice = invRes.rows[0];

    if (!invoice) {
      await client.query(
        `INSERT INTO payment_transactions (order_id, transaction_id, idempotency_key, gross_amount, payment_type, transaction_status, fraud_status, signature_valid, raw_payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8)`,
        [orderId, transactionId, idempotencyKey, grossAmount, paymentType, transactionStatus, fraudStatus, JSON.stringify(payload)]
      );
      return { notFound: true };
    }
    if (invoice.project_id !== initialProjectId) {
      const err = new Error('Relasi invoice dan proyek berubah saat pembayaran diproses. Silakan coba ulang webhook.');
      err.statusCode = 409;
      throw err;
    }

    // Record verified webhook transaction first (unique constraint guarantees zero duplicates)
    await client.query(
      `INSERT INTO payment_transactions (invoice_id, order_id, transaction_id, idempotency_key, gross_amount, payment_type, transaction_status, fraud_status, signature_valid, raw_payload)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9)`,
      [invoice.id, orderId, transactionId, idempotencyKey, grossAmount, paymentType, transactionStatus, fraudStatus, JSON.stringify(payload)]
    );

    // Prevent double payment if already paid
    if (invoice.status === 'lunas') {
      return { duplicate: true, invoice, message: 'Invoice sudah berstatus lunas sebelumnya.' };
    }

    // 3. Expired invoice cannot be paid (Criteria #4)
    const isExpired = invoice.status === 'kedaluwarsa' || new Date(invoice.expires_at).getTime() < Date.now();
    if (isExpired && mappedStatus === 'lunas') {
      await client.query(
        `UPDATE invoices SET status = 'kedaluwarsa', midtrans_transaction_status = $1, updated_at = NOW() WHERE id = $2`,
        [transactionStatus, invoice.id]
      );
      return { expiredBlocked: true, invoice };
    }

    // Verify gross_amount matches invoice amount on settlement
    if (mappedStatus === 'lunas' && Math.abs(grossAmount - Number(invoice.amount)) > 1) {
      await logger.alertPaymentFailure('Nominal pembayaran Midtrans tidak cocok dengan invoice', {
        orderId,
        expected: invoice.amount,
        received: grossAmount,
      });
      return { amountMismatch: true, invoice };
    }

    const paidAt = mappedStatus === 'lunas' ? new Date() : invoice.paid_at;

    const updatedInvRes = await client.query(
      `UPDATE invoices
       SET status = $1,
           midtrans_payment_type = COALESCE($2, midtrans_payment_type),
           midtrans_transaction_id = COALESCE($3, midtrans_transaction_id),
           midtrans_transaction_status = $4,
           paid_at = $5,
           updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [mappedStatus, paymentType, transactionId, transactionStatus, paidAt, invoice.id]
    );
    const updatedInvoice = updatedInvRes.rows[0];

    let project = null;
    let projectCompleted = false;
    if (mappedStatus === 'lunas' && invoice.project_id) {
      const projRes = await client.query('SELECT * FROM projects WHERE id = $1', [invoice.project_id]);
      project = projRes.rows[0];

      if (project) {
        // Package checkout projects remain pending until their first payment is verified.
        if ((invoice.invoice_type === 'dp' || invoice.invoice_type === 'paket') && project.status === 'menunggu_dp') {
          await client.query(
            `UPDATE projects SET start_date = COALESCE(start_date, CURRENT_DATE), updated_at = NOW()
             WHERE id = $1`,
            [project.id]
          );
          const startedMilestone = await client.query(
            `UPDATE milestones SET status = 'dikerjakan', updated_at = NOW()
             WHERE project_id = $1 AND order_index = 1 AND status = 'belum_mulai' AND archived_at IS NULL
             RETURNING id`,
            [project.id]
          );
          if (startedMilestone.rows[0]) {
            await client.query(
              `INSERT INTO milestone_status_history
                (project_id, milestone_id, from_status, to_status, change_source, reason)
               VALUES ($1,$2,'belum_mulai','dikerjakan','system','Pembayaran awal terverifikasi.')`,
              [project.id, startedMilestone.rows[0].id]
            );
          }
        }

        const state = await recalculateProjectState(client, project.id);
        project = state?.project || project;
        projectCompleted = Boolean(state?.completedNow);

        // Commission can be released when the full core contract value is paid.
        if (state && state.paidAmount >= Number(project.total_value || 0)) {
          await client.query(
            `UPDATE referrals SET status = 'siap_dibayar' WHERE project_id = $1 AND status = 'menunggu_pelunasan'`,
            [project.id]
          );
        }
      }
    }

    return {
      processed: true,
      invoice: updatedInvoice,
      clientInfo: {
        id: invoice.client_id,
        name: invoice.client_name,
        email: invoice.client_email,
        phone: invoice.client_phone,
        company_name: invoice.client_company,
      },
      project,
      projectCompleted,
      mappedStatus,
    };
  });

  if (txResult.duplicate) {
    return { ok: true, httpStatus: 200, duplicate: true, message: txResult.message };
  }
  if (txResult.notFound) {
    return { ok: false, httpStatus: 404, error: 'Order ID invoice tidak ditemukan.' };
  }
  if (txResult.expiredBlocked) {
    await logger.alertPaymentFailure('Upaya pembayaran pada invoice kedaluwarsa ditolak', {
      orderId,
      invoiceNumber: txResult.invoice.invoice_number,
    });
    return {
      ok: false,
      httpStatus: 409,
      error: 'Invoice sudah kedaluwarsa dan tidak dapat dibayar. Silakan minta admin menerbitkan ulang invoice.',
    };
  }
  if (txResult.amountMismatch) {
    return { ok: false, httpStatus: 400, error: 'Nominal pembayaran tidak sesuai dengan tagihan.' };
  }

  // Side effects outside DB transaction: Generate Receipt PDF + Send Email & WhatsApp
  if (txResult.mappedStatus === 'lunas') {
    try {
      const receipt = await generateReceiptPdf({
        invoice: txResult.invoice,
        client: txResult.clientInfo,
        project: txResult.project,
      });
      await query('UPDATE invoices SET receipt_pdf_path = $1 WHERE id = $2', [receipt.relativePath, txResult.invoice.id]);
    } catch (err) {
      logger.error('Failed generating receipt PDF', { error: err.message });
    }

    let nextPaymentText = '';
    if (txResult.project?.id) {
      try {
        const [propRes, msRes, invListRes] = await Promise.all([
          txResult.project.proposal_id
            ? query(
                'SELECT id, total_price, dp_percentage, termin_percentage, pelunasan_percentage, duration_days, milestones_plan FROM proposals WHERE id = $1',
                [txResult.project.proposal_id]
              )
            : Promise.resolve({ rows: [] }),
          query('SELECT id, order_index, title, status, due_date FROM milestones WHERE project_id = $1 ORDER BY order_index ASC', [
            txResult.project.id,
          ]),
          query('SELECT id, invoice_number, invoice_type, amount, status, due_date, paid_at FROM invoices WHERE project_id = $1', [
            txResult.project.id,
          ]),
        ]);
        const plan = buildProjectPaymentPlan({
          project: txResult.project,
          proposal: propRes.rows[0] || null,
          milestones: msRes.rows,
          invoices: invListRes.rows,
        });
        if (plan.isFullyPaid) {
          nextPaymentText = '\nStatus pembayaran proyek: LUNAS 100% — tidak ada tagihan lanjutan.';
        } else if (plan.nextPayment) {
          const estDate = plan.nextPayment.dueDate || plan.nextPayment.estimatedDate;
          nextPaymentText = `\nJadwal pembayaran berikutnya: ${plan.nextPayment.label} sebesar ${formatIDR(plan.nextPayment.amount)} — ${plan.nextPayment.whenText}${estDate ? ` (estimasi ${formatDateID(estDate)})` : ''}.`;
        }
      } catch (err) {
        logger.warn('Failed computing next payment note for notification', { error: err.message });
      }
    }

    const payUrl = txResult.invoice.public_token
      ? `${env.frontendUrl}/bayar/${txResult.invoice.public_token}`
      : `${env.frontendUrl}/`;

    await notifyUser({
      user: txResult.clientInfo,
      subject: `Pembayaran Lunas: ${txResult.invoice.invoice_number} — ${env.appName}`,
      message: `Halo ${txResult.clientInfo.name},\n\nPembayaran untuk invoice ${txResult.invoice.invoice_number} (${txResult.invoice.description}) sebesar ${formatIDR(txResult.invoice.amount)} telah diverifikasi LUNAS melalui Midtrans.${nextPaymentText}\nUnduh bukti pembayaran PDF resmi Anda di:\n${payUrl}`,
      whatsappMessage: `[${env.appName}] Pembayaran ${txResult.invoice.invoice_number} (${formatIDR(txResult.invoice.amount)}) LUNAS via Midtrans.${nextPaymentText} Unduh kwitansi PDF: ${payUrl}`,
      eventType: 'invoice_paid',
      metadata: { invoiceId: txResult.invoice.id, orderId, payUrl },
    });
    if (txResult.projectCompleted) {
      await notifyUser({
        user: txResult.clientInfo,
        subject: `Proyek Selesai: ${txResult.project.title}`,
        message: `Halo ${txResult.clientInfo.name}, proyek "${txResult.project.title}" telah selesai. Seluruh tahap disetujui dan pembayaran inti telah lunas. Terima kasih atas kepercayaan Anda!`,
        eventType: 'project_completed',
        metadata: { projectId: txResult.project.id },
      });
    }

    await recordAuditLog({
      userId: txResult.clientInfo.id,
      action: 'payment.invoice_paid',
      entityType: 'invoice',
      entityId: txResult.invoice.id,
      req,
      details: { orderId, amount: txResult.invoice.amount, paymentType },
    });
  } else if (['gagal', 'kedaluwarsa'].includes(txResult.mappedStatus)) {
    await logger.alertPaymentFailure(`Pembayaran berstatus ${txResult.mappedStatus}`, {
      orderId,
      invoiceNumber: txResult.invoice.invoice_number,
      transactionStatus,
    });
  }

  return {
    ok: true,
    httpStatus: 200,
    status: txResult.mappedStatus,
    invoice: txResult.invoice,
  };
}
