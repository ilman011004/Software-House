import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { env } from '../../config/env.js';
import { isStaffRole, requireAuth, requireRoles } from '../../middleware/auth.js';
import { recordAuditLog } from '../../middleware/audit.js';
import { formatIDR, generateCode, sanitizeText } from '../../utils/formatters.js';
import { computeMidtransSignature, createSnapTransaction } from '../../utils/midtrans.js';
import { generateReceiptPdf } from '../../utils/pdfGenerator.js';
import { notifyUser, runDueInvoiceReminders } from '../notifications/service.js';
import { runRecurringMaintenanceBilling } from './recurringService.js';
import { processMidtransWebhook } from './webhookService.js';

const router = Router();
const BILLING_ROLES = ['owner', 'admin', 'sales'];
const BILLING_ADMIN_ONLY = ['owner', 'admin'];
const CORE_INVOICE_TYPES = ['dp', 'paket', 'termin', 'pelunasan'];

async function validateProjectInvoice(client, projectId, amount, invoiceType, excludeInvoiceId = null) {
  const projectRes = await client.query('SELECT id, total_value, status FROM projects WHERE id = $1 FOR UPDATE', [projectId]);
  const project = projectRes.rows[0];
  if (!project) {
    const err = new Error('Proyek tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }
  if (project.status === 'dibatalkan') {
    const err = new Error('Tagihan tidak dapat diterbitkan untuk proyek yang sudah dibatalkan.');
    err.statusCode = 409;
    throw err;
  }
  if (!CORE_INVOICE_TYPES.includes(invoiceType)) return project;

  const reservedRes = await client.query(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS reserved_amount
     FROM invoices
     WHERE project_id = $1
       AND invoice_type IN ('dp','paket','termin','pelunasan')
       AND status IN ('belum_dibayar','menunggu_pembayaran','lunas')
       AND ($2::uuid IS NULL OR id <> $2)`,
    [projectId, excludeInvoiceId]
  );
  const reservedAmount = Number(reservedRes.rows[0].reserved_amount || 0);
  if (reservedAmount + Number(amount) > Number(project.total_value)) {
    const err = new Error('Total tagihan inti akan melebihi nilai kontrak yang disetujui. Periksa invoice yang sudah terbit dan nilai penawaran.');
    err.statusCode = 409;
    throw err;
  }
  return project;
}

// GET /api/billing/config — Public client key & mode for Midtrans Snap UI
router.get('/config', (_req, res) => {
  res.json({
    mode: env.midtrans.isSimulationMode ? 'simulation' : env.midtrans.isProduction ? 'production' : 'sandbox',
    clientKey: env.midtrans.clientKey || 'SB-Mid-client-SIMULATION',
    snapJsUrl: env.midtrans.isSimulationMode ? null : env.midtrans.snapJsUrl,
  });
});

// POST /api/billing/checkout-package — F-06: Checkout paket siap beli dengan pembayaran Midtrans
router.post('/checkout-package', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      package_slug: z.string().min(2),
      project_notes: z.string().max(2000).optional().default(''),
      business_name: z.string().max(180).optional().default(''),
      referral_code: z.string().max(32).optional().default(''),
    });
    const d = schema.parse(req.body);

    const pkgRes = await query("SELECT * FROM packages WHERE slug = $1 AND is_published = TRUE", [d.package_slug]);
    const pkg = pkgRes.rows[0];
    if (!pkg) return res.status(404).json({ error: 'Paket tidak ditemukan.' });
    if (pkg.mechanism !== 'checkout' && pkg.mechanism !== 'monthly') {
      return res.status(400).json({
        error: 'Paket ini menggunakan mekanisme penawaran custom. Silakan kirim brief proyek terlebih dahulu.',
      });
    }

    const created = await withTransaction(async (client) => {
      const projectCode = generateCode('PRJ');
      const targetEnd = new Date(Date.now() + Number(pkg.estimated_days || 14) * 86400000);
      const projTitle = `${pkg.name}${d.business_name ? ` — ${sanitizeText(d.business_name)}` : ''}`;

      const projRes = await client.query(
        `INSERT INTO projects (project_code, package_id, client_id, title, category, description, total_value, status, progress_percent, target_end_date)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'menunggu_dp',0,$8) RETURNING *`,
        [
          projectCode,
          pkg.id,
          req.user.id,
          projTitle,
          pkg.category,
          sanitizeText(d.project_notes || pkg.summary),
          pkg.price,
          targetEnd,
        ]
      );
      const project = projRes.rows[0];

      // Standard milestones for fixed-price package
      const defaultMilestones = [
        { title: 'Kickoff & Pengumpulan Materi', description: 'Pengumpulan logo, teks, aset gambar, dan struktur halaman', days: Math.max(2, Math.round(pkg.estimated_days * 0.25)) },
        { title: 'Desain & Pengembangan Website', description: 'Pembuatan tampilan responsif, SEO dasar, dan pengujian fungsi', days: Math.max(3, Math.round(pkg.estimated_days * 0.5)) },
        { title: 'Review Klien, Revisi & Go-Live', description: 'Persetujuan akhir, deploy ke domain/hosting, dan serah terima akses', days: Math.max(2, Math.round(pkg.estimated_days * 0.25)) },
      ];
      let cumDays = 0;
      for (let i = 0; i < defaultMilestones.length; i++) {
        cumDays += defaultMilestones[i].days;
        await client.query(
          `INSERT INTO milestones (project_id, order_index, title, description, due_date, status)
           VALUES ($1,$2,$3,$4,$5,'belum_mulai')`,
          [project.id, i + 1, defaultMilestones[i].title, defaultMilestones[i].description, new Date(Date.now() + cumDays * 86400000)]
        );
      }

      const invoiceNumber = generateCode('INV');
      const orderId = `KRSA-PKG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours checkout expiry

      const invRes = await client.query(
        `INSERT INTO invoices (invoice_number, order_id, project_id, package_id, client_id, invoice_type, description, amount, status, due_date, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'menunggu_pembayaran',$9,$9) RETURNING *`,
        [
          invoiceNumber,
          orderId,
          project.id,
          pkg.id,
          req.user.id,
          pkg.mechanism === 'monthly' ? 'pemeliharaan' : 'paket',
          `Pembayaran ${projTitle}`,
          pkg.price,
          expiresAt,
        ]
      );

      return { project, invoice: invRes.rows[0] };
    });

    const snap = await createSnapTransaction({
      orderId: created.invoice.order_id,
      amount: created.invoice.amount,
      customer: req.user,
      itemName: pkg.name,
      expiresAt: created.invoice.expires_at,
    });

    await query(
      `UPDATE invoices SET midtrans_snap_token = $1, midtrans_redirect_url = $2, updated_at = NOW() WHERE id = $3`,
      [snap.token, snap.redirect_url, created.invoice.id]
    );

    await recordAuditLog({
      userId: req.user.id,
      action: 'billing.package_checkout_created',
      entityType: 'invoice',
      entityId: created.invoice.id,
      req,
      details: { packageSlug: pkg.slug, amount: pkg.price, orderId: created.invoice.order_id },
    });

    res.status(201).json({
      project: created.project,
      invoice: { ...created.invoice, midtrans_snap_token: snap.token, midtrans_redirect_url: snap.redirect_url },
      midtrans: snap,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/billing/invoices — Client sees own invoices; Admin sees all invoices (F-11)
router.get('/invoices', requireAuth, async (req, res, next) => {
  try {
    // Auto-expire overdue unpaid invoices on read for instant accuracy
    await query(
      `UPDATE invoices SET status = 'kedaluwarsa', updated_at = NOW()
       WHERE status IN ('belum_dibayar', 'menunggu_pembayaran') AND expires_at < NOW()`
    );

    const canViewAllInvoices = BILLING_ROLES.includes(req.user.role);
    const result = await query(
      `SELECT i.*,
              u.name AS client_name, u.email AS client_email, u.company_name AS client_company,
              p.title AS project_title, p.project_code
       FROM invoices i
       JOIN users u ON u.id = i.client_id
       LEFT JOIN projects p ON p.id = i.project_id
       ${canViewAllInvoices ? '' : 'WHERE i.client_id = $1'}
       ORDER BY i.created_at DESC`,
      canViewAllInvoices ? [] : [req.user.id]
    );
    res.json({ invoices: result.rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/admin/invoices — Admin/Sales issues DP, Termin, Pelunasan, or Maintenance invoice (F-11)
router.post('/admin/invoices', requireAuth, requireRoles(...BILLING_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      project_id: z.string().uuid(),
      invoice_type: z.enum(['dp', 'termin', 'pelunasan', 'pemeliharaan', 'paket']),
      description: z.string().min(4).max(300),
      amount: z.coerce.number().int().positive(),
      due_days: z.coerce.number().int().min(1).max(60).default(7),
    });
    const d = schema.parse(req.body);

    const invoiceNumber = generateCode('INV');
    const orderId = `KRSA-${d.invoice_type.toUpperCase()}-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const dueDate = new Date(Date.now() + d.due_days * 86400000);

    const created = await withTransaction(async (client) => {
      const projRes = await client.query(
        `SELECT p.*, u.id AS client_id, u.name AS client_name, u.email AS client_email, u.phone AS client_phone
         FROM projects p JOIN users u ON u.id = p.client_id WHERE p.id = $1`,
        [d.project_id]
      );
      const proj = projRes.rows[0];
      if (!proj) return { missing: true };
      await validateProjectInvoice(client, proj.id, d.amount, d.invoice_type);
      const inserted = await client.query(
        `INSERT INTO invoices (invoice_number, order_id, project_id, client_id, invoice_type, description, amount, status, due_date, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'belum_dibayar',$8,$8) RETURNING *`,
        [invoiceNumber, orderId, proj.id, proj.client_id, d.invoice_type, sanitizeText(d.description), d.amount, dueDate]
      );
      return { invoice: inserted.rows[0], project: proj };
    });
    if (created.missing) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    const { invoice, project: proj } = created;
    await notifyUser({
      user: { id: proj.client_id, email: proj.client_email, phone: proj.client_phone },
      subject: `Invoice Baru ${invoice.invoice_number} — ${formatIDR(invoice.amount)}`,
      message: `Halo ${proj.client_name},\n\nInvoice baru telah diterbitkan untuk proyek "${proj.title}":\n${invoice.description}\nNominal: ${formatIDR(invoice.amount)}\nJatuh Tempo: ${dueDate.toLocaleDateString('id-ID')}\n\nBayar langsung lewat Midtrans di Portal Klien: ${env.frontendUrl}/portal/tagihan`,
      eventType: 'invoice_issued',
      metadata: { invoiceId: invoice.id },
    });

    await recordAuditLog({ userId: req.user.id, action: 'billing.invoice_issued', entityType: 'invoice', entityId: invoice.id, req });
    res.status(201).json({ invoice });
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/invoices/:id/pay — Generate/fetch Midtrans Snap token for an unpaid invoice (F-11)
router.post('/invoices/:id/pay', requireAuth, async (req, res, next) => {
  try {
    const invRes = await query(
      `SELECT i.*, u.name AS client_name, u.email AS client_email, u.phone AS client_phone
       FROM invoices i JOIN users u ON u.id = i.client_id WHERE i.id = $1`,
      [req.params.id]
    );
    const invoice = invRes.rows[0];
    if (!invoice) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });
    if (!isStaffRole(req.user.role) && invoice.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Anda tidak berhak membayar invoice ini.' });
    }
    if (invoice.status === 'lunas') {
      return res.status(400).json({ error: 'Invoice ini sudah lunas.' });
    }

    // Criteria #4 (F-12): Expired invoices CANNOT be paid
    if (invoice.status === 'kedaluwarsa' || new Date(invoice.expires_at).getTime() < Date.now()) {
      await query("UPDATE invoices SET status = 'kedaluwarsa', updated_at = NOW() WHERE id = $1", [invoice.id]);
      return res.status(400).json({
        error: 'Invoice ini sudah kedaluwarsa dan tidak dapat dibayar. Hubungi admin untuk menerbitkan ulang invoice.',
      });
    }

    const snap = await createSnapTransaction({
      orderId: invoice.order_id,
      amount: invoice.amount,
      customer: {
        name: invoice.client_name,
        email: invoice.client_email,
        phone: invoice.client_phone,
      },
      itemName: invoice.description,
      expiresAt: invoice.expires_at,
    });

    await query(
      `UPDATE invoices
       SET status = 'menunggu_pembayaran', midtrans_snap_token = $1, midtrans_redirect_url = $2, updated_at = NOW()
       WHERE id = $3`,
      [snap.token, snap.redirect_url, invoice.id]
    );

    res.json({
      invoice: { ...invoice, status: 'menunggu_pembayaran', midtrans_snap_token: snap.token },
      midtrans: snap,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/admin/invoices/:id/reissue — Admin/Sales re-issues an expired/failed invoice (F-12 Criteria #4)
router.post('/admin/invoices/:id/reissue', requireAuth, requireRoles(...BILLING_ROLES), async (req, res, next) => {
  try {
    const { due_days: dueDays } = z.object({ due_days: z.coerce.number().int().min(1).max(60).optional().default(7) }).parse(req.body || {});
    const newInvoiceNumber = generateCode('INV');
    const newOrderId = `KRSA-RE-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const newDueDate = new Date(Date.now() + dueDays * 86400000);

    const created = await withTransaction(async (client) => {
      const previewRes = await client.query('SELECT * FROM invoices WHERE id = $1', [req.params.id]);
      const previewInvoice = previewRes.rows[0];
      if (!previewInvoice) return { missing: true };
      if (previewInvoice.status === 'lunas') {
        const err = new Error('Invoice yang sudah lunas tidak dapat diterbitkan ulang.');
        err.statusCode = 400;
        throw err;
      }
      if (!['kedaluwarsa', 'gagal', 'dibatalkan'].includes(previewInvoice.status)) {
        const err = new Error('Hanya invoice kedaluwarsa, gagal, atau dibatalkan yang dapat diterbitkan ulang.');
        err.statusCode = 409;
        throw err;
      }
      if (previewInvoice.project_id) {
        await validateProjectInvoice(
          client,
          previewInvoice.project_id,
          previewInvoice.amount,
          previewInvoice.invoice_type,
          previewInvoice.id
        );
      }

      const oldRes = await client.query(
        `SELECT i.*, u.name AS client_name, u.email AS client_email, u.phone AS client_phone
         FROM invoices i JOIN users u ON u.id = i.client_id
         WHERE i.id = $1 FOR UPDATE OF i`,
        [req.params.id]
      );
      const oldInv = oldRes.rows[0];
      if (!oldInv) return { missing: true };
      if (oldInv.project_id !== previewInvoice.project_id) {
        const err = new Error('Relasi invoice berubah saat diterbitkan ulang. Muat ulang data sebelum mencoba kembali.');
        err.statusCode = 409;
        throw err;
      }
      if (oldInv.status === 'lunas') {
        const err = new Error('Invoice yang sudah lunas tidak dapat diterbitkan ulang.');
        err.statusCode = 400;
        throw err;
      }
      if (!['kedaluwarsa', 'gagal', 'dibatalkan'].includes(oldInv.status)) {
        const err = new Error('Hanya invoice kedaluwarsa, gagal, atau dibatalkan yang dapat diterbitkan ulang.');
        err.statusCode = 409;
        throw err;
      }
      const inserted = await client.query(
        `INSERT INTO invoices (
          invoice_number, order_id, project_id, package_id, client_id, invoice_type,
          description, amount, status, due_date, expires_at, reissued_from_id
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'belum_dibayar',$9,$9,$10) RETURNING *`,
        [
          newInvoiceNumber,
          newOrderId,
          oldInv.project_id,
          oldInv.package_id,
          oldInv.client_id,
          oldInv.invoice_type,
          oldInv.description,
          oldInv.amount,
          newDueDate,
          oldInv.id,
        ]
      );
      return { invoice: inserted.rows[0], oldInvoice: oldInv };
    });
    if (created.missing) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });
    const { invoice: reissuedInvoice, oldInvoice: oldInv } = created;

    await notifyUser({
      user: { id: oldInv.client_id, email: oldInv.client_email, phone: oldInv.client_phone },
      subject: `Invoice Diterbitkan Ulang: ${newInvoiceNumber}`,
      message: `Halo ${oldInv.client_name},\n\nInvoice ${oldInv.invoice_number} yang kedaluwarsa telah diterbitkan ulang dengan nomor baru ${newInvoiceNumber} sebesar ${formatIDR(oldInv.amount)}.\nSilakan bayar melalui Midtrans di Portal Klien: ${env.frontendUrl}/portal/tagihan`,
      eventType: 'invoice_reissued',
    });

    await recordAuditLog({
      userId: req.user.id,
      action: 'billing.invoice_reissued',
      entityType: 'invoice',
      entityId: reissuedInvoice.id,
      req,
      details: { previousInvoiceId: oldInv.id },
    });

    res.status(201).json({ message: 'Invoice baru berhasil diterbitkan ulang.', invoice: reissuedInvoice });
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/midtrans/webhook — Official Midtrans Notification URL (F-12)
router.post('/midtrans/webhook', async (req, res, next) => {
  try {
    const result = await processMidtransWebhook(req.body, { req });
    res.status(result.httpStatus).json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/simulate-midtrans-payment — DIBLOKIR TOTAL di NODE_ENV=production (meski key kosong) & hanya aktif di mode simulasi dev!
router.post('/simulate-midtrans-payment', requireAuth, async (req, res, next) => {
  try {
    if (env.isProd || process.env.NODE_ENV === 'production' || !env.midtrans.isSimulationMode) {
      return res.status(403).json({
        error: 'Endpoint simulasi pembayaran diblokir total pada server produksi.',
      });
    }
    const schema = z.object({
      order_id: z.string().min(4),
      payment_type: z.enum(['qris', 'bank_transfer', 'gopay', 'credit_card', 'cstore']).default('qris'),
      outcome: z.enum(['settlement', 'pending', 'expire', 'deny']).default('settlement'),
    });
    const d = schema.parse(req.body);

    const invRes = await query('SELECT * FROM invoices WHERE order_id = $1', [d.order_id]);
    const invoice = invRes.rows[0];
    if (!invoice) return res.status(404).json({ error: 'Invoice dengan Order ID tersebut tidak ditemukan.' });
    if (!isStaffRole(req.user.role) && invoice.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }

    const statusCode = d.outcome === 'settlement' ? '200' : d.outcome === 'pending' ? '201' : '202';
    const grossAmount = `${Number(invoice.amount)}.00`;
    const transactionId = `SIM-TX-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const signatureKey = computeMidtransSignature({
      orderId: invoice.order_id,
      statusCode,
      grossAmount,
    });

    const simulatedPayload = {
      order_id: invoice.order_id,
      transaction_id: transactionId,
      transaction_status: d.outcome,
      fraud_status: 'accept',
      payment_type: d.payment_type,
      gross_amount: grossAmount,
      status_code: statusCode,
      signature_key: signatureKey,
      transaction_time: new Date().toISOString(),
    };

    const result = await processMidtransWebhook(simulatedPayload, { req });
    res.status(result.httpStatus).json({
      simulated: true,
      webhookResult: result,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/admin/invoices/:id/remind — Manual reminder via Email & WhatsApp (F-13)
router.post('/admin/invoices/:id/remind', requireAuth, requireRoles(...BILLING_ROLES), async (req, res, next) => {
  try {
    const resInv = await query(
      `SELECT i.*, u.name AS client_name, u.email AS client_email, u.phone AS client_phone
       FROM invoices i JOIN users u ON u.id = i.client_id WHERE i.id = $1`,
      [req.params.id]
    );
    const inv = resInv.rows[0];
    if (!inv) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });
    if (inv.status === 'lunas') return res.status(400).json({ error: 'Invoice sudah lunas.' });

    await notifyUser({
      user: { id: inv.client_id, email: inv.client_email, phone: inv.client_phone },
      subject: `Pengingat Tagihan ${inv.invoice_number} — ${env.appName}`,
      message: `Halo ${inv.client_name},\n\nKami mengingatkan tagihan ${inv.invoice_number} (${inv.description}) sebesar ${formatIDR(inv.amount)}.\nSilakan bayar melalui Midtrans di Portal Klien: ${env.frontendUrl}/portal/tagihan`,
      eventType: 'invoice_manual_reminder',
    });

    await query('UPDATE invoices SET reminder_count = reminder_count + 1, last_reminder_at = NOW() WHERE id = $1', [inv.id]);
    res.json({ message: 'Pengingat tagihan telah dikirim via Email & WhatsApp.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/admin/run-reminders — Trigger F-13 batch reminder job on demand
router.post('/admin/run-reminders', requireAuth, requireRoles(...BILLING_ROLES), async (_req, res, next) => {
  try {
    const summary = await runDueInvoiceReminders();
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/admin/run-recurring-billing — Trigger penagihan pemeliharaan bulanan berulang (Owner & Admin)
router.post('/admin/run-recurring-billing', requireAuth, requireRoles(...BILLING_ADMIN_ONLY), async (_req, res, next) => {
  try {
    const summary = await runRecurringMaintenanceBilling();
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

// GET /api/billing/invoices/:id/receipt — Download Receipt PDF for paid invoice (auto-generates if missing)
router.get('/invoices/:id/receipt', requireAuth, async (req, res, next) => {
  try {
    const invRes = await query(
      `SELECT i.*, u.name AS client_name, u.email AS client_email, u.company_name AS client_company,
              p.title AS project_title, p.project_code
       FROM invoices i
       JOIN users u ON u.id = i.client_id
       LEFT JOIN projects p ON p.id = i.project_id
       WHERE i.id = $1`,
      [req.params.id]
    );
    const inv = invRes.rows[0];
    if (!inv) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });
    if (!isStaffRole(req.user.role) && inv.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }
    if (inv.status !== 'lunas') {
      return res.status(400).json({ error: 'Kwitansi PDF hanya tersedia untuk invoice yang sudah lunas.' });
    }

    let relativePath = inv.receipt_pdf_path;
    let fullPath = relativePath ? path.resolve(env.storageRoot, relativePath) : null;

    if (!fullPath || !fullPath.startsWith(path.resolve(env.storageRoot)) || !fs.existsSync(fullPath)) {
      const receipt = await generateReceiptPdf({
        invoice: inv,
        client: { name: inv.client_name, email: inv.client_email, company_name: inv.client_company },
        project: inv.project_title ? { title: inv.project_title, project_code: inv.project_code } : null,
      });
      relativePath = receipt.relativePath;
      fullPath = receipt.filePath;
      await query('UPDATE invoices SET receipt_pdf_path = $1 WHERE id = $2', [relativePath, inv.id]);
    }

    res.download(fullPath, `Kwitansi-${inv.invoice_number}.pdf`);
  } catch (err) {
    next(err);
  }
});

// GET /api/billing/admin/webhook-logs — View Midtrans webhook audit trail (Khusus Owner & Admin)
router.get('/admin/webhook-logs', requireAuth, requireRoles(...BILLING_ADMIN_ONLY), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, invoice_id, order_id, transaction_id, gross_amount, payment_type, transaction_status, fraud_status, signature_valid, processed_at
       FROM payment_transactions ORDER BY processed_at DESC LIMIT 100`
    );
    res.json({ logs: result.rows });
  } catch (err) {
    next(err);
  }
});

export default router;
