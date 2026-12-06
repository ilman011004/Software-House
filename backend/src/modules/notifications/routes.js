import { Router } from 'express';
import { query } from '../../config/db.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();

// GET /api/notifications/admin/reports — F-20: Laporan pendapatan, invoice tertunggak, dan konversi leads (Khusus Owner & Admin)
router.get('/admin/reports', requireAuth, requireRoles('owner', 'admin'), async (_req, res, next) => {
  try {
    const [
      revenueRes,
      monthlyRevenueRes,
      overdueRes,
      leadFunnelRes,
      projectsRes,
      referralsRes,
    ] = await Promise.all([
      query(`
        SELECT
          COALESCE(SUM(CASE WHEN status = 'lunas' THEN amount ELSE 0 END), 0)::bigint AS total_revenue,
          COALESCE(SUM(CASE WHEN status IN ('belum_dibayar', 'menunggu_pembayaran') THEN amount ELSE 0 END), 0)::bigint AS pending_receivables,
          COALESCE(SUM(CASE WHEN status = 'kedaluwarsa' THEN amount ELSE 0 END), 0)::bigint AS expired_amount,
          COUNT(*) FILTER (WHERE status = 'lunas')::int AS paid_invoices_count,
          COUNT(*) FILTER (WHERE status IN ('belum_dibayar', 'menunggu_pembayaran') AND due_date < NOW())::int AS overdue_count
        FROM invoices
      `),
      query(`
        SELECT
          TO_CHAR(DATE_TRUNC('month', COALESCE(paid_at, created_at)), 'YYYY-MM') AS month,
          COALESCE(SUM(amount), 0)::bigint AS revenue,
          COUNT(*)::int AS tx_count
        FROM invoices
        WHERE status = 'lunas'
        GROUP BY 1
        ORDER BY 1 ASC
        LIMIT 12
      `),
      query(`
        SELECT i.id, i.invoice_number, i.description, i.amount, i.status, i.due_date, i.reminder_count,
               u.name AS client_name, u.email AS client_email, u.phone AS client_phone
        FROM invoices i
        JOIN users u ON u.id = i.client_id
        WHERE i.status IN ('belum_dibayar', 'menunggu_pembayaran', 'kedaluwarsa')
        ORDER BY i.due_date ASC
        LIMIT 20
      `),
      query(`
        SELECT CASE WHEN status = 'dihubungi' THEN 'baru' ELSE status END AS status,
               COUNT(*)::int AS count,
               COALESCE(SUM(estimated_min_price), 0)::bigint AS est_min_total
        FROM leads
        GROUP BY 1
      `),
      query(`
        SELECT status, COUNT(*)::int AS count, COALESCE(SUM(total_value), 0)::bigint AS value_total
        FROM projects
        GROUP BY status
      `),
      query(`
        SELECT r.*, u1.name AS referrer_name, u1.referral_code, u2.name AS referred_client_name, p.title AS project_title
        FROM referrals r
        JOIN users u1 ON u1.id = r.referrer_user_id
        JOIN users u2 ON u2.id = r.referred_client_id
        LEFT JOIN projects p ON p.id = r.project_id
        ORDER BY r.created_at DESC
      `),
    ]);

    const funnelMap = { baru: 0, penawaran: 0, menang: 0, kalah: 0, selesai: 0 };
    let totalLeads = 0;
    for (const row of leadFunnelRes.rows) {
      funnelMap[row.status] = row.count;
      totalLeads += row.count;
    }
    const conversionRate = totalLeads > 0 ? Number(((funnelMap.menang / totalLeads) * 100).toFixed(1)) : 0;

    res.json({
      revenue: revenueRes.rows[0],
      monthlyRevenue: monthlyRevenueRes.rows,
      unpaidAndOverdue: overdueRes.rows,
      leadFunnel: funnelMap,
      totalLeads,
      conversionRate,
      projectSummary: projectsRes.rows,
      referrals: referralsRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notifications/admin/referrals/:id/pay — Mark referral commission paid (Khusus Owner & Admin)
router.patch('/admin/referrals/:id/pay', requireAuth, requireRoles('owner', 'admin'), async (req, res, next) => {
  try {
    const updated = await query(
      `UPDATE referrals SET status = 'dibayar', paid_at = NOW() WHERE id = $1 AND status = 'siap_dibayar' RETURNING *`,
      [req.params.id]
    );
    if (!updated.rows[0]) {
      return res.status(400).json({ error: 'Komisi referral hanya bisa dibayar setelah proyek klien rujukan berstatus lunas.' });
    }
    res.json({ referral: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/notifications/admin/logs — Email & WhatsApp notification log viewer (Khusus Owner & Admin)
router.get('/admin/logs', requireAuth, requireRoles('owner', 'admin'), async (_req, res, next) => {
  try {
    const result = await query('SELECT * FROM notification_logs ORDER BY created_at DESC LIMIT 100');
    res.json({ logs: result.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/notifications/admin/audit-logs — Security & Activity Audit Logs (Khusus Owner & Admin)
router.get('/admin/audit-logs', requireAuth, requireRoles('owner', 'admin'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT a.*, u.name AS user_name, u.email AS user_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC LIMIT 100`
    );
    res.json({ logs: result.rows });
  } catch (err) {
    next(err);
  }
});

export default router;
