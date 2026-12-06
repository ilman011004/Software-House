import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { query } from '../../config/db.js';
import { logger } from '../../utils/logger.js';
import { getSiteSettings } from '../../utils/siteSettings.js';

let transporter = null;

function getEmailTransporter() {
  if (transporter) return transporter;
  if (env.smtp.host && env.smtp.user) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
}

/**
 * Kirim Email (F-21). Jika SMTP belum dikonfigurasi, otomatis tercatat
 * dengan status 'simulasi' di tabel notification_logs agar transparan di dasbor admin.
 */
export async function sendEmail({ userId = null, to, subject, text, html, eventType, metadata = {} }) {
  if (!to) return null;
  const mailer = getEmailTransporter();
  let status = 'simulasi';
  let errorMessage = null;

  if (mailer) {
    try {
      const site = await getSiteSettings();
      const fromAddress = process.env.SMTP_FROM || `${site.brand_name} <${site.email}>`;
      await mailer.sendMail({
        from: fromAddress,
        to,
        subject,
        text,
        html: html || `<div style="font-family:sans-serif;line-height:1.6;color:#0f172a">${text.replace(/\n/g, '<br/>')}</div>`,
      });
      status = 'terkirim';
    } catch (err) {
      status = 'gagal';
      errorMessage = err.message;
      logger.error('Failed to send email notification', { to, eventType, error: err.message });
    }
  } else {
    logger.info('[SIMULASI EMAIL]', { to, subject, eventType });
  }

  try {
    await query(
      `INSERT INTO notification_logs (user_id, channel, recipient, subject, message, event_type, status, error_message, metadata)
       VALUES ($1, 'email', $2, $3, $4, $5, $6, $7, $8)`,
      [userId, to, subject, text, eventType, status, errorMessage, JSON.stringify(metadata)]
    );
  } catch (err) {
    logger.warn('Failed to log email notification', { error: err.message });
  }

  return { status, errorMessage };
}

/**
 * Kirim WhatsApp (F-13, F-21) melalui adapter gateway (Fonnte/Wablas/Meta) atau simulasi.
 */
export async function sendWhatsApp({ userId = null, phone, message, eventType, metadata = {} }) {
  if (!phone) return null;
  const normalizedPhone = String(phone).replace(/[^0-9]/g, '').replace(/^0/, '62');
  let status = 'simulasi';
  let errorMessage = null;

  if (env.whatsapp.apiUrl && env.whatsapp.apiToken) {
    try {
      const response = await fetch(env.whatsapp.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: env.whatsapp.apiToken,
        },
        body: JSON.stringify({
          target: normalizedPhone,
          message,
        }),
      });
      if (!response.ok) {
        throw new Error(`WhatsApp gateway HTTP ${response.status}`);
      }
      status = 'terkirim';
    } catch (err) {
      status = 'gagal';
      errorMessage = err.message;
      logger.error('Failed to send WhatsApp notification', { phone: normalizedPhone, eventType, error: err.message });
    }
  } else {
    logger.info('[SIMULASI WHATSAPP]', { phone: normalizedPhone, eventType });
  }

  try {
    await query(
      `INSERT INTO notification_logs (user_id, channel, recipient, subject, message, event_type, status, error_message, metadata)
       VALUES ($1, 'whatsapp', $2, NULL, $3, $4, $5, $6, $7)`,
      [userId, normalizedPhone, message, eventType, status, errorMessage, JSON.stringify(metadata)]
    );
  } catch (err) {
    logger.warn('Failed to log WhatsApp notification', { error: err.message });
  }

  return { status, errorMessage };
}

/**
 * Kirim notifikasi ganda Email + WhatsApp untuk status penting
 */
export async function notifyUser({ user, subject, message, whatsappMessage, eventType, metadata = {} }) {
  const results = {};
  if (user?.email) {
    results.email = await sendEmail({
      userId: user.id || null,
      to: user.email,
      subject,
      text: message,
      eventType,
      metadata,
    });
  }
  if (user?.phone) {
    results.whatsapp = await sendWhatsApp({
      userId: user.id || null,
      phone: user.phone,
      message: whatsappMessage || `[${env.appName}] ${subject}\n${message}`,
      eventType,
      metadata,
    });
  }
  return results;
}

/**
 * F-13: Pengingat otomatis tagihan jatuh tempo (H-2, H-0, dan lewat jatuh tempo)
 */
export async function runDueInvoiceReminders() {
  try {
    // 1. Mark expired invoices automatically
    await query(
      `UPDATE invoices
       SET status = 'kedaluwarsa', updated_at = NOW()
       WHERE status IN ('belum_dibayar', 'menunggu_pembayaran')
         AND expires_at < NOW()`
    );

    // 2. Find upcoming/due invoices needing reminders (not reminded in last 24h)
    const res = await query(
      `SELECT i.*, u.name AS client_name, u.email AS client_email, u.phone AS client_phone
       FROM invoices i
       JOIN users u ON u.id = i.client_id
       WHERE i.status IN ('belum_dibayar', 'menunggu_pembayaran')
         AND i.due_date <= NOW() + INTERVAL '2 days'
         AND (i.last_reminder_at IS NULL OR i.last_reminder_at < NOW() - INTERVAL '24 hours')`
    );

    for (const inv of res.rows) {
      const amountFormatted = new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(inv.amount);

      const payUrl = inv.public_token ? `${env.frontendUrl}/bayar/${inv.public_token}` : `${env.frontendUrl}/`;
      await notifyUser({
        user: { id: inv.client_id, email: inv.client_email, phone: inv.client_phone },
        subject: `Pengingat Tagihan ${inv.invoice_number} — ${env.appName}`,
        message: `Halo ${inv.client_name},\n\nTagihan ${inv.invoice_number} (${inv.description}) sebesar ${amountFormatted} akan jatuh tempo pada ${new Date(inv.due_date).toLocaleDateString('id-ID')}.\nSilakan selesaikan pembayaran langsung tanpa login di:\n${payUrl}`,
        whatsappMessage: `[${env.appName}] Halo ${inv.client_name}, pengingat tagihan ${inv.invoice_number} (${amountFormatted}) mendekati jatuh tempo. Bayar mudah di: ${payUrl}`,
        eventType: 'invoice_due_reminder',
        metadata: { invoiceId: inv.id, invoiceNumber: inv.invoice_number, payUrl },
      });

      await query(
        `UPDATE invoices SET reminder_count = reminder_count + 1, last_reminder_at = NOW() WHERE id = $1`,
        [inv.id]
      );
    }

    return { remindedCount: res.rows.length };
  } catch (err) {
    logger.error('Failed running due invoice reminders', { error: err.message });
    return { remindedCount: 0, error: err.message };
  }
}
