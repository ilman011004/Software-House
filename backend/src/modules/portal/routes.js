import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../config/db.js';
import { env } from '../../config/env.js';
import { isStaffRole, requireAuth, requireStaff } from '../../middleware/auth.js';
import { uploadMiddleware } from '../../middleware/upload.js';
import { generateCode, sanitizeText } from '../../utils/formatters.js';
import { getSiteSettings } from '../../utils/siteSettings.js';
import { buildProjectPaymentPlan } from '../../utils/paymentSchedule.js';
import { notifyUser, sendEmail } from '../notifications/service.js';

const router = Router();

// GET /api/portal/summary — Client profile overview (pesanan/biodata, proyek, tagihan, penawaran, pesan)
router.get('/summary', requireAuth, async (req, res, next) => {
  try {
    const [leads, projects, invoices, proposals, contractsRes, tickets, referrals] = await Promise.all([
      query('SELECT * FROM leads WHERE user_id = $1 OR LOWER(email) = LOWER($2) ORDER BY created_at DESC', [req.user.id, req.user.email]),
      query('SELECT id, project_code, proposal_id, title, category, status, progress_percent, total_value, start_date, target_end_date, created_at FROM projects WHERE client_id = $1 ORDER BY updated_at DESC', [req.user.id]),
      query('SELECT id, project_id, invoice_number, order_id, description, amount, status, due_date, paid_at, invoice_type, midtrans_payment_type, receipt_pdf_path FROM invoices WHERE client_id = $1 ORDER BY created_at DESC', [req.user.id]),
      query('SELECT id, proposal_number, share_token, title, total_price, dp_percentage, termin_percentage, pelunasan_percentage, milestones_plan, status, valid_until, duration_days FROM proposals WHERE client_id = $1 OR LOWER(client_email) = LOWER($2) ORDER BY created_at DESC', [req.user.id, req.user.email]),
      query(
        `SELECT c.id, c.contract_number, c.project_id, c.proposal_id, c.signed_by_name, c.signed_at, c.created_at,
                p.project_code, p.title AS project_title, p.total_value
         FROM contracts c
         LEFT JOIN projects p ON p.id = c.project_id
         WHERE c.client_id = $1
         ORDER BY c.created_at DESC`,
        [req.user.id]
      ),
      query("SELECT id, ticket_code, subject, category, status, updated_at FROM tickets WHERE client_id = $1 ORDER BY updated_at DESC LIMIT 20", [req.user.id]),
      query('SELECT * FROM referrals WHERE referrer_user_id = $1 ORDER BY created_at DESC', [req.user.id]),
    ]);

    const projectIds = projects.rows.map((p) => p.id);
    const milestonesRes =
      projectIds.length > 0
        ? await query(
            'SELECT id, project_id, order_index, title, status, due_date FROM milestones WHERE project_id = ANY($1::uuid[]) AND archived_at IS NULL ORDER BY order_index ASC',
            [projectIds]
          )
        : { rows: [] };

    const proposalById = new Map(proposals.rows.map((p) => [p.id, p]));
    const contractByProjectId = new Map();
    for (const c of contractsRes.rows) {
      if (c.project_id && !contractByProjectId.has(c.project_id)) {
        contractByProjectId.set(c.project_id, c);
      }
    }
    const projectsWithPaymentPlan = projects.rows.map((proj) => {
      const projMilestones = milestonesRes.rows.filter((m) => m.project_id === proj.id);
      const projInvoices = invoices.rows.filter((inv) => inv.project_id === proj.id);
      const linkedProposal = proj.proposal_id ? proposalById.get(proj.proposal_id) || null : null;
      return {
        ...proj,
        contract: contractByProjectId.get(proj.id) || null,
        paymentPlan: buildProjectPaymentPlan({
          project: proj,
          proposal: linkedProposal,
          milestones: projMilestones,
          invoices: projInvoices,
        }),
      };
    });

    const unpaidTotal = invoices.rows
      .filter((i) => ['belum_dibayar', 'menunggu_pembayaran'].includes(i.status))
      .reduce((acc, i) => acc + Number(i.amount), 0);
    const orders = leads.rows.map((lead) => ({
      ...lead,
      status: lead.status === 'dihubungi' ? 'baru' : lead.status,
    }));

    res.json({
      stats: {
        submittedOrders: leads.rows.length,
        activeProjects: projects.rows.filter((p) => !['selesai', 'dibatalkan'].includes(p.status)).length,
        totalProjects: projects.rows.length,
        pendingProposals: proposals.rows.filter((p) => p.status === 'terkirim').length,
        unpaidInvoicesCount: invoices.rows.filter((i) => ['belum_dibayar', 'menunggu_pembayaran'].includes(i.status)).length,
        unpaidTotal,
        openTickets: tickets.rows.filter((t) => t.status !== 'selesai').length,
      },
      orders,
      projects: projectsWithPaymentPlan,
      contracts: contractsRes.rows,
      invoices: invoices.rows,
      recentInvoices: invoices.rows.slice(0, 5),
      proposals: proposals.rows,
      pendingProposals: proposals.rows.filter((p) => ['terkirim', 'revisi_diminta'].includes(p.status)),
      recentTickets: tickets.rows,
      referrals: referrals.rows,
    });
  } catch (err) {
    next(err);
  }
});

// =========================
// TICKETS (F-16: Tiket dukungan & revisi dengan riwayat percakapan)
// =========================

router.get('/tickets', requireAuth, async (req, res, next) => {
  try {
    const staff = isStaffRole(req.user.role);
    const result = await query(
      `SELECT t.*, p.title AS project_title, p.project_code, u.name AS client_name,
              (SELECT COUNT(*)::int FROM ticket_messages tm WHERE tm.ticket_id = t.id) AS message_count
       FROM tickets t
       JOIN projects p ON p.id = t.project_id
       JOIN users u ON u.id = t.client_id
       ${staff ? '' : 'WHERE t.client_id = $1'}
       ORDER BY t.updated_at DESC`,
      staff ? [] : [req.user.id]
    );
    res.json({ tickets: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/tickets/:id', requireAuth, async (req, res, next) => {
  try {
    const tRes = await query(
      `SELECT t.*, p.title AS project_title, p.project_code, u.name AS client_name
       FROM tickets t
       JOIN projects p ON p.id = t.project_id
       JOIN users u ON u.id = t.client_id
       WHERE t.id = $1`,
      [req.params.id]
    );
    const ticket = tRes.rows[0];
    if (!ticket) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    if (!isStaffRole(req.user.role) && ticket.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }

    const msgRes = await query(
      `SELECT tm.*, u.name AS sender_name, u.role AS sender_role
       FROM ticket_messages tm
       JOIN users u ON u.id = tm.sender_id
       WHERE tm.ticket_id = $1 ${isStaffRole(req.user.role) ? '' : 'AND tm.is_internal = FALSE'}
       ORDER BY tm.created_at ASC`,
      [ticket.id]
    );
    res.json({ ticket, messages: msgRes.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/tickets', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      project_id: z.string().uuid(),
      milestone_id: z.string().uuid().nullable().optional(),
      subject: z.string().min(4, 'Subjek minimal 4 karakter').max(200),
      category: z.enum(['revisi', 'bug', 'dukungan', 'pertanyaan']).default('revisi'),
      priority: z.enum(['rendah', 'sedang', 'tinggi']).default('sedang'),
      message: z.string().min(5, 'Pesan minimal 5 karakter').max(3000),
    });
    const d = schema.parse(req.body);

    const projRes = await query('SELECT * FROM projects WHERE id = $1', [d.project_id]);
    const project = projRes.rows[0];
    if (!project) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    if (!isStaffRole(req.user.role) && project.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke proyek tersebut.' });
    }

    const ticketCode = generateCode('TKT');
    const created = await query(
      `INSERT INTO tickets (ticket_code, project_id, milestone_id, client_id, assigned_to, subject, category, priority, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'terbuka') RETURNING *`,
      [
        ticketCode,
        project.id,
        d.milestone_id || null,
        project.client_id,
        project.pm_id || null,
        sanitizeText(d.subject),
        d.category,
        d.priority,
      ]
    );

    await query(
      `INSERT INTO ticket_messages (ticket_id, sender_id, message) VALUES ($1,$2,$3)`,
      [created.rows[0].id, req.user.id, sanitizeText(d.message)]
    );

    let pmEmail = null;
    if (project.pm_id) {
      const pmRes = await query('SELECT email FROM users WHERE id = $1 AND is_active = TRUE', [project.pm_id]);
      pmEmail = pmRes.rows[0]?.email || null;
    }
    const site = await getSiteSettings();
    await sendEmail({
      to: pmEmail || site.email,
      subject: `[Tiket Baru ${ticketCode}] ${d.subject}`,
      text: `Klien ${req.user.name} membuka tiket (${d.category} / ${d.priority}) pada proyek "${project.title}":\n\n${d.message}`,
      eventType: 'ticket_created',
    });

    res.status(201).json({ ticket: created.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.post('/tickets/:id/messages', requireAuth, uploadMiddleware.single('attachment'), async (req, res, next) => {
  try {
    const tRes = await query(
      `SELECT t.*, u.email AS client_email, u.phone AS client_phone, u.name AS client_name
       FROM tickets t JOIN users u ON u.id = t.client_id WHERE t.id = $1`,
      [req.params.id]
    );
    const ticket = tRes.rows[0];
    if (!ticket) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    const staff = isStaffRole(req.user.role);
    if (!staff && ticket.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }

    const { message } = z.object({ message: z.string().min(2).max(3000) }).parse(req.body);
    const inserted = await query(
      `INSERT INTO ticket_messages (ticket_id, sender_id, message, attachment_path, attachment_name)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [
        ticket.id,
        req.user.id,
        sanitizeText(message),
        req.file ? `uploads/${req.file.filename}` : null,
        req.file ? req.file.originalname : null,
      ]
    );

    const nextStatus = staff ? 'menunggu_klien' : 'diproses';
    await query('UPDATE tickets SET status = $1, updated_at = NOW() WHERE id = $2', [nextStatus, ticket.id]);

    if (staff) {
      await notifyUser({
        user: { id: ticket.client_id, email: ticket.client_email, phone: ticket.client_phone },
        subject: `Balasan Tiket ${ticket.ticket_code}: ${ticket.subject}`,
        message: `Tim kami membalas tiket Anda:\n\n"${message}"\n\nLihat percakapan di Portal Klien: ${env.frontendUrl}/portal/tiket`,
        eventType: 'ticket_replied',
      });
    }

    res.status(201).json({ messageItem: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/tickets/:id/status', requireAuth, async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['terbuka', 'diproses', 'menunggu_klien', 'selesai']) }).parse(req.body);
    const tRes = await query('SELECT * FROM tickets WHERE id = $1', [req.params.id]);
    const ticket = tRes.rows[0];
    if (!ticket) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    if (!isStaffRole(req.user.role) && ticket.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }
    const updated = await query('UPDATE tickets SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *', [status, ticket.id]);
    res.json({ ticket: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// =========================
// POST-HANDOVER TESTIMONIAL & RATING (F-22)
// =========================

router.post('/projects/:projectId/review', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      rating: z.coerce.number().int().min(1).max(5),
      quote: z.string().min(10, 'Ulasan minimal 10 karakter').max(1500),
      client_role: z.string().max(120).optional().default('Pemilik / Klien'),
    });
    const d = schema.parse(req.body);

    const projRes = await query('SELECT * FROM projects WHERE id = $1 AND client_id = $2', [
      req.params.projectId,
      req.user.id,
    ]);
    const project = projRes.rows[0];
    if (!project) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    if (!['serah_terima', 'selesai'].includes(project.status)) {
      return res.status(400).json({ error: 'Ulasan dapat diberikan setelah proyek memasuki tahap serah terima atau selesai.' });
    }

    const existing = await query('SELECT id FROM testimonials WHERE project_id = $1', [project.id]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Anda sudah memberikan ulasan untuk proyek ini.' });
    }

    const inserted = await query(
      `INSERT INTO testimonials (project_id, client_id, client_name, client_role, company_name, rating, quote, is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE) RETURNING *`,
      [
        project.id,
        req.user.id,
        req.user.name,
        sanitizeText(d.client_role),
        req.user.company_name || '',
        d.rating,
        sanitizeText(d.quote),
      ]
    );
    res.status(201).json({ message: 'Terima kasih atas rating dan ulasan Anda!', testimonial: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin list & update contact messages
router.get('/admin/contact-messages', requireAuth, requireStaff, async (_req, res, next) => {
  try {
    const result = await query('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 100');
    res.json({ messages: result.rows });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/contact-messages/:id', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['baru', 'dibalas', 'selesai']) }).parse(req.body);
    const updated = await query('UPDATE contact_messages SET status = $1 WHERE id = $2 RETURNING *', [status, req.params.id]);
    if (!updated.rows[0]) return res.status(404).json({ error: 'Pesan kontak tidak ditemukan.' });
    res.json({ messageItem: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
