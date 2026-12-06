import crypto from 'crypto';
import { query } from '../../config/db.js';
import { env } from '../../config/env.js';
import { formatIDR, generateCode } from '../../utils/formatters.js';
import { logger } from '../../utils/logger.js';
import { getSiteSettings } from '../../utils/siteSettings.js';
import { notifyUser } from '../notifications/service.js';

const BILLING_CYCLE_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Pure helper untuk menentukan apakah proyek pemeliharaan bulanan sudah jatuh jadwal tagihan baru.
 */
export function isDueForRecurringBilling({ latestInvoiceCreatedAt, hasOpenInvoice, now = Date.now(), cycleDays = BILLING_CYCLE_DAYS }) {
  if (hasOpenInvoice) return false;
  if (!latestInvoiceCreatedAt) return true;
  const elapsedMs = new Date(now).getTime() - new Date(latestInvoiceCreatedAt).getTime();
  return elapsedMs >= cycleDays * MS_PER_DAY;
}

/**
 * Penjadwal otomatis tagihan pemeliharaan bulanan (idempoten):
 * - Mencari proyek pemeliharaan aktif (`category = 'maintenance'` atau paket `mechanism = 'monthly'`)
 * - Hanya menerbitkan tagihan baru jika tidak ada tagihan pemeliharaan yang masih terbuka
 *   dan tagihan terakhir sudah berumur >= 30 hari.
 */
export async function runRecurringMaintenanceBilling() {
  try {
    const site = await getSiteSettings();
    const res = await query(`
      SELECT
        p.id AS project_id,
        p.project_code,
        p.title AS project_title,
        p.total_value,
        p.client_id,
        p.package_id,
        pkg.price AS package_price,
        u.name AS client_name,
        u.email AS client_email,
        u.phone AS client_phone,
        (
          SELECT MAX(i.created_at)
          FROM invoices i
          WHERE i.project_id = p.id AND i.invoice_type = 'pemeliharaan'
        ) AS latest_invoice_created_at,
        EXISTS (
          SELECT 1
          FROM invoices i
          WHERE i.project_id = p.id
            AND i.invoice_type = 'pemeliharaan'
            AND i.status IN ('belum_dibayar', 'menunggu_pembayaran')
        ) AS has_open_invoice
      FROM projects p
      JOIN users u ON u.id = p.client_id
      LEFT JOIN packages pkg ON pkg.id = p.package_id
      WHERE p.status IN ('berjalan', 'selesai')
        AND (p.category = 'maintenance' OR pkg.mechanism = 'monthly')
        AND u.is_active = TRUE
        AND u.deleted_at IS NULL
    `);

    const createdInvoices = [];
    const periodLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date());

    for (const row of res.rows) {
      const due = isDueForRecurringBilling({
        latestInvoiceCreatedAt: row.latest_invoice_created_at,
        hasOpenInvoice: Boolean(row.has_open_invoice),
      });
      if (!due) continue;

      const amount = Number(row.package_price || row.total_value || 0);
      if (amount <= 0) continue;

      const invoiceNumber = generateCode('INV');
      const orderId = `KRSA-MNT-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const dueDate = new Date(Date.now() + 7 * MS_PER_DAY);
      const description = `Pemeliharaan Bulanan (${periodLabel}) — ${row.project_title}`;

      const inserted = await query(
        `INSERT INTO invoices (invoice_number, order_id, project_id, package_id, client_id, invoice_type, description, amount, status, due_date, expires_at)
         VALUES ($1,$2,$3,$4,$5,'pemeliharaan',$6,$7,'belum_dibayar',$8,$8) RETURNING *`,
        [invoiceNumber, orderId, row.project_id, row.package_id || null, row.client_id, description, amount, dueDate]
      );

      const inv = inserted.rows[0];
      createdInvoices.push(inv);

      const payUrl = inv.public_token ? `${env.frontendUrl}/bayar/${inv.public_token}` : `${env.frontendUrl}/`;
      await notifyUser({
        user: { id: row.client_id, email: row.client_email, phone: row.client_phone },
        subject: `Tagihan Pemeliharaan Bulanan ${inv.invoice_number} — ${site.brand_name}`,
        message: `Halo ${row.client_name},\n\nTagihan pemeliharaan bulanan untuk "${row.project_title}" periode ${periodLabel} sebesar ${formatIDR(amount)} telah diterbitkan.\nJatuh tempo: ${dueDate.toLocaleDateString('id-ID')}.\nBayar langsung tanpa login di:\n${payUrl}`,
        whatsappMessage: `[${site.brand_name}] Halo ${row.client_name}, tagihan pemeliharaan ${periodLabel} (${inv.invoice_number}) sebesar ${formatIDR(amount)} sudah terbit. Bayar langsung di: ${payUrl}`,
        eventType: 'recurring_maintenance_invoice_issued',
        metadata: { invoiceId: inv.id, projectId: row.project_id, period: periodLabel, payUrl },
      });
    }

    if (createdInvoices.length > 0) {
      logger.info('Recurring maintenance invoices generated', { count: createdInvoices.length });
    }
    return { generatedCount: createdInvoices.length, invoices: createdInvoices };
  } catch (err) {
    logger.error('Failed running recurring maintenance billing', { error: err.message });
    return { generatedCount: 0, invoices: [], error: err.message };
  }
}
