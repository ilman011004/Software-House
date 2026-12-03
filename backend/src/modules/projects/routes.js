import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { query } from '../../config/db.js';
import { env } from '../../config/env.js';
import { isStaffRole, requireAuth, requireRoles, requireStaff } from '../../middleware/auth.js';
import { uploadMiddleware } from '../../middleware/upload.js';
import { recordAuditLog } from '../../middleware/audit.js';
import { sanitizeText } from '../../utils/formatters.js';
import { getSiteSettings } from '../../utils/siteSettings.js';
import { buildProjectPaymentPlan } from '../../utils/paymentSchedule.js';
import { notifyUser, sendEmail } from '../notifications/service.js';

const router = Router();

async function ensureProjectAccess(projectId, user) {
  const res = await query('SELECT * FROM projects WHERE id = $1', [projectId]);
  const project = res.rows[0];
  if (!project) return { error: 'Proyek tidak ditemukan.', status: 404 };
  if (!isStaffRole(user.role) && project.client_id !== user.id) {
    return { error: 'Akses ditolak. File dan data proyek hanya dapat diakses pemiliknya (UU PDP).', status: 403 };
  }
  return { project };
}

async function recalculateProjectProgress(projectId) {
  const res = await query('SELECT status FROM milestones WHERE project_id = $1', [projectId]);
  const rows = res.rows;
  if (rows.length === 0) return 0;
  const approvedCount = rows.filter((m) => m.status === 'disetujui').length;
  const inProgressCount = rows.filter((m) => ['dikerjakan', 'menunggu_persetujuan', 'revisi_diminta'].includes(m.status)).length;
  const progress = Math.min(100, Math.round(((approvedCount + inProgressCount * 0.35) / rows.length) * 100));

  let nextProjectStatus = null;
  if (approvedCount === rows.length) {
    nextProjectStatus = 'serah_terima';
  } else if (rows.some((m) => m.status === 'revisi_diminta')) {
    nextProjectStatus = 'revisi';
  } else if (rows.some((m) => m.status === 'menunggu_persetujuan')) {
    nextProjectStatus = 'menunggu_review';
  }

  await query(
    `UPDATE projects
     SET progress_percent = $1,
         status = CASE WHEN status NOT IN ('menunggu_dp','selesai','dibatalkan') AND $2::text IS NOT NULL THEN $2 ELSE status END,
         updated_at = NOW()
     WHERE id = $3`,
    [progress, nextProjectStatus, projectId]
  );
  return progress;
}

// GET /api/projects — Client sees own projects; Staff sees all projects (F-14, F-18)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const staff = isStaffRole(req.user.role);
    const result = await query(
      `SELECT p.*,
              c.name AS client_name, c.email AS client_email, c.company_name AS client_company,
              pm.name AS pm_name, dev.name AS lead_dev_name,
              (SELECT COUNT(*)::int FROM milestones m WHERE m.project_id = p.id) AS milestone_total,
              (SELECT COUNT(*)::int FROM milestones m WHERE m.project_id = p.id AND m.status = 'disetujui') AS milestone_approved
       FROM projects p
       JOIN users c ON c.id = p.client_id
       LEFT JOIN users pm ON pm.id = p.pm_id
       LEFT JOIN users dev ON dev.id = p.lead_dev_id
       ${staff ? '' : 'WHERE p.client_id = $1'}
       ORDER BY p.created_at DESC`,
      staff ? [] : [req.user.id]
    );
    res.json({ projects: result.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/projects/:id — Full detail: milestones, files, contracts, invoices (F-14)
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const access = await ensureProjectAccess(req.params.id, req.user);
    if (access.error) return res.status(access.status).json({ error: access.error });

    const [detailRes, milestonesRes, filesRes, contractsRes, invoicesRes, reviewRes] = await Promise.all([
      query(
        `SELECT p.*, c.name AS client_name, c.email AS client_email, c.company_name AS client_company,
                pm.name AS pm_name, dev.name AS lead_dev_name
         FROM projects p
         JOIN users c ON c.id = p.client_id
         LEFT JOIN users pm ON pm.id = p.pm_id
         LEFT JOIN users dev ON dev.id = p.lead_dev_id
         WHERE p.id = $1`,
        [req.params.id]
      ),
      query('SELECT * FROM milestones WHERE project_id = $1 ORDER BY order_index ASC, created_at ASC', [req.params.id]),
      query(
        `SELECT pf.*, u.name AS uploaded_by_name
         FROM project_files pf
         LEFT JOIN users u ON u.id = pf.uploaded_by
         WHERE pf.project_id = $1
         ORDER BY pf.created_at DESC`,
        [req.params.id]
      ),
      query('SELECT * FROM contracts WHERE project_id = $1 ORDER BY created_at DESC', [req.params.id]),
      query('SELECT * FROM invoices WHERE project_id = $1 ORDER BY created_at ASC', [req.params.id]),
      query('SELECT * FROM testimonials WHERE project_id = $1 LIMIT 1', [req.params.id]),
    ]);

    const projectRow = detailRes.rows[0];
    let linkedProposal = null;
    if (projectRow?.proposal_id) {
      const propRes = await query(
        'SELECT id, proposal_number, total_price, dp_percentage, termin_percentage, pelunasan_percentage, duration_days, milestones_plan FROM proposals WHERE id = $1',
        [projectRow.proposal_id]
      );
      linkedProposal = propRes.rows[0] || null;
    }

    const paymentPlan = buildProjectPaymentPlan({
      project: projectRow,
      proposal: linkedProposal,
      milestones: milestonesRes.rows,
      invoices: invoicesRes.rows,
    });

    res.json({
      project: projectRow,
      milestones: milestonesRes.rows,
      files: filesRes.rows,
      contracts: contractsRes.rows,
      invoices: invoicesRes.rows,
      paymentPlan,
      testimonial: reviewRes.rows[0] || null,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/projects/:id — Owner/Admin/PM update project status, assignees, schedule (F-18)
router.patch('/:id', requireAuth, requireRoles('owner', 'admin', 'pm'), async (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['menunggu_dp', 'berjalan', 'menunggu_review', 'revisi', 'serah_terima', 'selesai', 'dibatalkan']).optional(),
      pm_id: z.string().uuid().nullable().optional(),
      lead_dev_id: z.string().uuid().nullable().optional(),
      progress_percent: z.coerce.number().int().min(0).max(100).optional(),
      start_date: z.string().optional(),
      target_end_date: z.string().optional(),
    });
    const d = schema.parse(req.body);

    const updated = await query(
      `UPDATE projects
       SET status = COALESCE($1, status),
           pm_id = COALESCE($2, pm_id),
           lead_dev_id = COALESCE($3, lead_dev_id),
           progress_percent = COALESCE($4, progress_percent),
           start_date = COALESCE($5::date, start_date),
           target_end_date = COALESCE($6::date, target_end_date),
           completed_at = CASE WHEN $1 = 'selesai' THEN NOW() ELSE completed_at END,
           updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [
        d.status || null,
        d.pm_id !== undefined ? d.pm_id : null,
        d.lead_dev_id !== undefined ? d.lead_dev_id : null,
        d.progress_percent !== undefined ? d.progress_percent : null,
        d.start_date || null,
        d.target_end_date || null,
        req.params.id,
      ]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    res.json({ project: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:id/milestones — Admin adds milestone (F-18)
router.post('/:id/milestones', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(200),
      description: z.string().optional().default(''),
      deliverables_note: z.string().optional().default(''),
      due_date: z.string().optional().nullable(),
      order_index: z.coerce.number().int().positive().optional(),
    });
    const d = schema.parse(req.body);

    const maxRes = await query('SELECT COALESCE(MAX(order_index), 0)::int AS max_idx FROM milestones WHERE project_id = $1', [req.params.id]);
    const idx = d.order_index || maxRes.rows[0].max_idx + 1;

    const inserted = await query(
      `INSERT INTO milestones (project_id, order_index, title, description, deliverables_note, due_date, status)
       VALUES ($1,$2,$3,$4,$5,$6,'belum_mulai') RETURNING *`,
      [req.params.id, idx, sanitizeText(d.title), sanitizeText(d.description), sanitizeText(d.deliverables_note), d.due_date || null]
    );
    await recalculateProjectProgress(req.params.id);
    res.status(201).json({ milestone: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/projects/:id/milestones/:milestoneId — Admin updates milestone status/notes (F-18)
router.patch('/:id/milestones/:milestoneId', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(200).optional(),
      description: z.string().optional(),
      deliverables_note: z.string().optional(),
      due_date: z.string().nullable().optional(),
      status: z.enum(['belum_mulai', 'dikerjakan', 'menunggu_persetujuan', 'revisi_diminta', 'disetujui']).optional(),
    });
    const d = schema.parse(req.body);

    const updated = await query(
      `UPDATE milestones
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           deliverables_note = COALESCE($3, deliverables_note),
           due_date = COALESCE($4::date, due_date),
           status = COALESCE($5, status),
           updated_at = NOW()
       WHERE id = $6 AND project_id = $7 RETURNING *`,
      [
        d.title ? sanitizeText(d.title) : null,
        d.description !== undefined ? sanitizeText(d.description) : null,
        d.deliverables_note !== undefined ? sanitizeText(d.deliverables_note) : null,
        d.due_date || null,
        d.status || null,
        req.params.milestoneId,
        req.params.id,
      ]
    );
    const milestone = updated.rows[0];
    if (!milestone) return res.status(404).json({ error: 'Milestone tidak ditemukan.' });

    const progress = await recalculateProjectProgress(req.params.id);

    // Notify client if milestone is ready for review
    if (d.status === 'menunggu_persetujuan') {
      const projRes = await query(
        `SELECT p.title AS project_title, u.id, u.name, u.email, u.phone
         FROM projects p JOIN users u ON u.id = p.client_id WHERE p.id = $1`,
        [req.params.id]
      );
      const info = projRes.rows[0];
      if (info) {
        await notifyUser({
          user: info,
          subject: `Milestone Siap Ditinjau: ${milestone.title}`,
          message: `Halo ${info.name},\n\nHasil pengerjaan milestone "${milestone.title}" pada proyek "${info.project_title}" telah dikirim tim kami dan siap Anda tinjau.\nSilakan setujui atau kirim catatan revisi melalui Portal Klien: ${env.frontendUrl}/portal/proyek/${req.params.id}`,
          eventType: 'milestone_ready_for_review',
        });
      }
    }

    res.json({ milestone, progress });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:id/milestones/:milestoneId/review — Client Approves or Requests Revision (F-15)
router.post('/:id/milestones/:milestoneId/review', requireAuth, async (req, res, next) => {
  try {
    const access = await ensureProjectAccess(req.params.id, req.user);
    if (access.error) return res.status(access.status).json({ error: access.error });

    const schema = z.object({
      decision: z.enum(['approve', 'request_revision']),
      feedback: z.string().max(3000).optional().default(''),
    });
    const { decision, feedback } = schema.parse(req.body);

    if (decision === 'request_revision' && feedback.trim().length < 5) {
      return res.status(400).json({ error: 'Mohon tuliskan catatan revisi minimal 5 karakter agar tim dapat menindaklanjuti.' });
    }

    const nextStatus = decision === 'approve' ? 'disetujui' : 'revisi_diminta';
    const updated = await query(
      `UPDATE milestones
       SET status = $1,
           client_feedback = $2,
           approved_at = CASE WHEN $1 = 'disetujui' THEN NOW() ELSE approved_at END,
           revision_count = CASE WHEN $1 = 'revisi_diminta' THEN revision_count + 1 ELSE revision_count END,
           updated_at = NOW()
       WHERE id = $3 AND project_id = $4 RETURNING *`,
      [nextStatus, sanitizeText(feedback), req.params.milestoneId, req.params.id]
    );
    const milestone = updated.rows[0];
    if (!milestone) return res.status(404).json({ error: 'Milestone tidak ditemukan.' });

    const progress = await recalculateProjectProgress(req.params.id);

    let pmEmail = null;
    if (access.project?.pm_id) {
      const pmRes = await query('SELECT email FROM users WHERE id = $1 AND is_active = TRUE', [access.project.pm_id]);
      pmEmail = pmRes.rows[0]?.email || null;
    }
    const site = await getSiteSettings();
    await sendEmail({
      to: pmEmail || site.email,
      subject:
        decision === 'approve'
          ? `[Milestone Disetujui] ${milestone.title}`
          : `[Revisi Milestone Diminta] ${milestone.title}`,
      text: `Klien ${req.user.name} memberikan keputusan "${nextStatus}" untuk milestone "${milestone.title}".\nCatatan: ${feedback || '(Tidak ada catatan)'}`,
      eventType: decision === 'approve' ? 'milestone_approved' : 'milestone_revision_requested',
    });

    await recordAuditLog({
      userId: req.user.id,
      action: `milestone.${decision}`,
      entityType: 'milestone',
      entityId: milestone.id,
      req,
      details: { projectId: req.params.id, feedback },
    });

    res.json({
      message:
        decision === 'approve'
          ? 'Milestone berhasil disetujui! Progres proyek telah diperbarui.'
          : 'Permintaan revisi telah dicatat dan diteruskan ke Project Manager.',
      milestone,
      progress,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:id/files — Upload deliverable or document (F-18)
router.post('/:id/files', requireAuth, uploadMiddleware.single('file'), async (req, res, next) => {
  try {
    const access = await ensureProjectAccess(req.params.id, req.user);
    if (access.error) return res.status(access.status).json({ error: access.error });
    if (!req.file) return res.status(400).json({ error: 'File wajib diunggah.' });

    const category = ['deliverable', 'dokumen', 'desain', 'kontrak', 'lainnya'].includes(req.body.category)
      ? req.body.category
      : 'deliverable';
    const milestoneId = req.body.milestone_id || null;

    const inserted = await query(
      `INSERT INTO project_files (project_id, milestone_id, uploaded_by, file_name, stored_path, mime_type, file_size, category)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        req.params.id,
        milestoneId,
        req.user.id,
        req.file.originalname,
        `uploads/${req.file.filename}`,
        req.file.mimetype,
        req.file.size,
        category,
      ]
    );

    res.status(201).json({ file: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/projects/:id/files/:fileId/download — Strict ownership check (UU PDP)
router.get('/:id/files/:fileId/download', requireAuth, async (req, res, next) => {
  try {
    const access = await ensureProjectAccess(req.params.id, req.user);
    if (access.error) return res.status(access.status).json({ error: access.error });

    const fileRes = await query('SELECT * FROM project_files WHERE id = $1 AND project_id = $2', [
      req.params.fileId,
      req.params.id,
    ]);
    const file = fileRes.rows[0];
    if (!file) return res.status(404).json({ error: 'File tidak ditemukan.' });

    const fullPath = path.resolve(env.storageRoot, file.stored_path);
    if (!fullPath.startsWith(path.resolve(env.storageRoot)) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Berkas fisik tidak ditemukan di penyimpanan.' });
    }

    res.download(fullPath, file.file_name);
  } catch (err) {
    next(err);
  }
});

// GET /api/projects/:id/contracts/:contractId/download — Auto-generated PDF Contract (F-10)
router.get('/:id/contracts/:contractId/download', requireAuth, async (req, res, next) => {
  try {
    const access = await ensureProjectAccess(req.params.id, req.user);
    if (access.error) return res.status(access.status).json({ error: access.error });

    const contRes = await query('SELECT * FROM contracts WHERE id = $1 AND project_id = $2', [
      req.params.contractId,
      req.params.id,
    ]);
    const contract = contRes.rows[0];
    if (!contract) return res.status(404).json({ error: 'Dokumen kontrak tidak ditemukan.' });

    const fullPath = path.resolve(env.storageRoot, contract.pdf_path);
    if (!fullPath.startsWith(path.resolve(env.storageRoot)) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'File PDF kontrak tidak tersedia.' });
    }

    res.download(fullPath, `Kontrak-${contract.contract_number}.pdf`);
  } catch (err) {
    next(err);
  }
});

export default router;
