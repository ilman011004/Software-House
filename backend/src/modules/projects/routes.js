import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { env } from '../../config/env.js';
import { isStaffRole, requireAuth, requireRoles, requireStaff } from '../../middleware/auth.js';
import { uploadMiddleware } from '../../middleware/upload.js';
import { recordAuditLog } from '../../middleware/audit.js';
import { sanitizeText } from '../../utils/formatters.js';
import { getSiteSettings } from '../../utils/siteSettings.js';
import { buildProjectPaymentPlan } from '../../utils/paymentSchedule.js';
import { isMilestoneStatusOverrideRequired, lockProjectWorkflow, recalculateProjectState } from './workflow.js';
import { notifyUser, sendEmail } from '../notifications/service.js';

const router = Router();

async function notifyProjectCompleted(project, userOverride = null) {
  if (!project?.id || !project.client_id) return;
  const clientRes = userOverride
    ? { rows: [userOverride] }
    : await query('SELECT id, name, email, phone FROM users WHERE id = $1', [project.client_id]);
  const client = clientRes.rows[0];
  if (!client) return;
  await notifyUser({
    user: client,
    subject: `Proyek Selesai: ${project.title}`,
    message: `Halo ${client.name}, proyek "${project.title}" telah selesai. Seluruh tahap telah disetujui dan pembayaran inti telah lunas. Detail proyek dapat dilihat di Portal Klien: ${env.frontendUrl}/profil?tab=pesanan`,
    eventType: 'project_completed',
    metadata: { projectId: project.id },
  });
}

async function ensureProjectAccess(projectId, user) {
  const res = await query('SELECT * FROM projects WHERE id = $1', [projectId]);
  const project = res.rows[0];
  if (!project) return { error: 'Proyek tidak ditemukan.', status: 404 };
  if (!isStaffRole(user.role) && project.client_id !== user.id) {
    return { error: 'Akses ditolak. File dan data proyek hanya dapat diakses pemiliknya (UU PDP).', status: 403 };
  }
  return { project };
}

// GET /api/projects — Client sees own projects; Staff sees all projects (F-14, F-18)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const staff = isStaffRole(req.user.role);
    const result = await query(
      `SELECT p.*, l.id AS lead_id, l.lead_code,
              c.name AS client_name, c.email AS client_email,
              COALESCE(p.client_company, l.company_name, c.company_name) AS client_company,
              pm.name AS pm_name, dev.name AS lead_dev_name,
              (SELECT COUNT(*)::int FROM milestones m WHERE m.project_id = p.id AND m.archived_at IS NULL) AS milestone_total,
              (SELECT COUNT(*)::int FROM milestones m WHERE m.project_id = p.id AND m.archived_at IS NULL AND m.status = 'disetujui') AS milestone_approved
       FROM projects p
       JOIN users c ON c.id = p.client_id
       LEFT JOIN proposals pr ON pr.id = p.proposal_id
       LEFT JOIN leads l ON l.id = COALESCE(p.lead_id, pr.lead_id)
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

    const [detailRes, milestonesRes, archivedMilestonesRes, filesRes, contractsRes, invoicesRes, reviewRes] = await Promise.all([
      query(
        `SELECT p.*, l.id AS lead_id, l.lead_code, l.project_title AS order_title,
                c.name AS client_name, c.email AS client_email,
                COALESCE(NULLIF(c.phone, ''), l.phone, '') AS client_phone,
                COALESCE(p.client_company, l.company_name, c.company_name) AS client_company,
                pm.name AS pm_name, dev.name AS lead_dev_name
         FROM projects p
         JOIN users c ON c.id = p.client_id
         LEFT JOIN proposals pr ON pr.id = p.proposal_id
         LEFT JOIN leads l ON l.id = COALESCE(p.lead_id, pr.lead_id)
         LEFT JOIN users pm ON pm.id = p.pm_id
         LEFT JOIN users dev ON dev.id = p.lead_dev_id
         WHERE p.id = $1`,
        [req.params.id]
      ),
      query(
        `SELECT m.*,
                COALESCE((
                  SELECT json_agg(json_build_object(
                    'from_status', h.from_status, 'to_status', h.to_status,
                    'change_source', h.change_source, 'reason', h.reason, 'is_override', h.is_override,
                    'created_at', h.created_at, 'changed_by_name', u.name
                  ) ORDER BY h.created_at DESC)
                  FROM milestone_status_history h
                  LEFT JOIN users u ON u.id = h.changed_by
                  WHERE h.milestone_id = m.id
                ), '[]'::json) AS status_history
         FROM milestones m
         WHERE m.project_id = $1 AND m.archived_at IS NULL
         ORDER BY m.order_index ASC, m.created_at ASC`,
        [req.params.id]
      ),
      query(
        `SELECT m.*, TRUE AS archived,
                COALESCE((
                  SELECT json_agg(json_build_object(
                    'from_status', h.from_status, 'to_status', h.to_status,
                    'change_source', h.change_source, 'reason', h.reason, 'is_override', h.is_override,
                    'created_at', h.created_at, 'changed_by_name', u.name
                  ) ORDER BY h.created_at DESC)
                  FROM milestone_status_history h
                  LEFT JOIN users u ON u.id = h.changed_by
                  WHERE h.milestone_id = m.id
                ), '[]'::json) AS status_history
         FROM milestones m
         WHERE m.project_id = $1 AND m.archived_at IS NOT NULL
         ORDER BY m.order_index ASC, m.archived_at DESC`,
        [req.params.id]
      ),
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
      archivedMilestones: archivedMilestonesRes.rows,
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

// PATCH /api/projects/:id — Project status and progress are derived from milestones and invoices.
router.patch('/:id', requireAuth, requireRoles('owner', 'admin', 'pm'), async (req, res, next) => {
  try {
    const schema = z.object({
      pm_id: z.string().uuid().nullable().optional(),
      lead_dev_id: z.string().uuid().nullable().optional(),
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      target_end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    }).strict();
    const d = schema.parse(req.body);

    const updated = await query(
      `UPDATE projects
       SET pm_id = CASE WHEN $1 THEN $2 ELSE pm_id END,
           lead_dev_id = CASE WHEN $3 THEN $4 ELSE lead_dev_id END,
           start_date = CASE WHEN $5 THEN $6::date ELSE start_date END,
           target_end_date = CASE WHEN $7 THEN $8::date ELSE target_end_date END,
           updated_at = NOW()
       WHERE id = $9 RETURNING *`,
      [
        d.pm_id !== undefined,
        d.pm_id ?? null,
        d.lead_dev_id !== undefined,
        d.lead_dev_id ?? null,
        d.start_date !== undefined,
        d.start_date ?? null,
        d.target_end_date !== undefined,
        d.target_end_date ?? null,
        req.params.id,
      ]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    res.json({ project: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:id/milestones — Owner/Admin/PM adds a milestone.
router.post('/:id/milestones', requireAuth, requireRoles('owner', 'admin', 'pm'), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(3).max(200),
      description: z.string().max(3000).optional().default(''),
      deliverables_note: z.string().max(3000).optional().default(''),
      due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      order_index: z.coerce.number().int().positive().optional(),
    }).strict();
    const d = schema.parse(req.body);

    const result = await withTransaction(async (client) => {
      const currentProject = await lockProjectWorkflow(client, req.params.id);
      if (!currentProject) return null;
      if (['selesai', 'dibatalkan'].includes(currentProject.status)) {
        const err = new Error('Tahap tidak dapat ditambah pada proyek yang sudah selesai atau dibatalkan.');
        err.statusCode = 409;
        throw err;
      }
      const maxRes = await client.query(
        'SELECT COALESCE(MAX(order_index), 0)::int AS max_idx FROM milestones WHERE project_id = $1 AND archived_at IS NULL',
        [req.params.id]
      );
      const idx = d.order_index || maxRes.rows[0].max_idx + 1;
      if (idx > maxRes.rows[0].max_idx + 1) {
        const err = new Error('Urutan tahap tidak boleh melompati tahap yang tersedia.');
        err.statusCode = 400;
        throw err;
      }

      const inserted = await client.query(
        `INSERT INTO milestones (project_id, order_index, title, description, deliverables_note, due_date, status)
         VALUES ($1,$2,$3,$4,$5,$6,'belum_mulai') RETURNING *`,
        [
          req.params.id,
          idx,
          sanitizeText(d.title),
          sanitizeText(d.description),
          sanitizeText(d.deliverables_note),
          d.due_date ?? null,
        ]
      );
      if (idx <= maxRes.rows[0].max_idx) {
        await client.query(
          `UPDATE milestones SET order_index = order_index + 1
           WHERE project_id = $1 AND archived_at IS NULL AND id <> $2 AND order_index >= $3`,
          [req.params.id, inserted.rows[0].id, idx]
        );
      }
      await client.query(
        `INSERT INTO milestone_status_history
          (project_id, milestone_id, changed_by, from_status, to_status, change_source, reason)
         VALUES ($1,$2,$3,NULL,'belum_mulai','admin','Tahap dibuat.')`,
        [req.params.id, inserted.rows[0].id, req.user.id]
      );
      const state = await recalculateProjectState(client, req.params.id);
      return { milestone: inserted.rows[0], state };
    });
    if (!result) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    res.status(201).json({ milestone: result.milestone, project: result.state.project, progress: result.state.progress });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/projects/:id/milestones/:milestoneId — Edit, reorder, and update a milestone.
router.patch('/:id/milestones/:milestoneId', requireAuth, requireRoles('owner', 'admin', 'pm'), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(3).max(200).optional(),
      description: z.string().max(3000).optional(),
      deliverables_note: z.string().max(3000).optional(),
      due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      order_index: z.coerce.number().int().positive().optional(),
      status: z.enum(['belum_mulai', 'dikerjakan', 'menunggu_persetujuan', 'revisi_diminta', 'disetujui']).optional(),
      override_client_decision: z.boolean().optional().default(false),
      reason: z.string().trim().min(10).max(1000).optional(),
    }).strict().refine((value) => Object.keys(value).some((key) => key !== 'override_client_decision' && key !== 'reason'), {
      message: 'Minimal satu perubahan tahap harus diisi.',
    });
    const d = schema.parse(req.body);
    let notification = null;
    const result = await withTransaction(async (client) => {
      const project = await lockProjectWorkflow(client, req.params.id);
      if (!project) return null;
      if (['selesai', 'dibatalkan'].includes(project.status)) {
        const err = new Error('Tahap pada proyek selesai atau dibatalkan tidak dapat diubah.');
        err.statusCode = 409;
        throw err;
      }
      const milestoneRes = await client.query(
        `SELECT * FROM milestones
         WHERE id = $1 AND project_id = $2 AND archived_at IS NULL
         FOR UPDATE`,
        [req.params.milestoneId, req.params.id]
      );
      const current = milestoneRes.rows[0];
      if (!current) return null;

      const statusChanged = d.status !== undefined && d.status !== current.status;
      let isOverride = false;
      if (statusChanged) {
        if (isMilestoneStatusOverrideRequired(current.status, d.status)) {
          if (!d.override_client_decision || !d.reason) {
            const err = new Error('Perubahan manual pada status keputusan klien memerlukan konfirmasi dan alasan.');
            err.statusCode = 400;
            throw err;
          }
          isOverride = true;
        }
      }

      const updatedRes = await client.query(
        `UPDATE milestones
         SET title = CASE WHEN $1 THEN $2 ELSE title END,
             description = CASE WHEN $3 THEN $4 ELSE description END,
             deliverables_note = CASE WHEN $5 THEN $6 ELSE deliverables_note END,
             due_date = CASE WHEN $7 THEN $8::date ELSE due_date END,
             status = CASE WHEN $9 THEN $10 ELSE status END,
             approved_at = CASE WHEN $11 THEN NOW() WHEN $9 AND $10 <> 'disetujui' THEN NULL ELSE approved_at END,
             updated_at = NOW()
         WHERE id = $12 AND project_id = $13
         RETURNING *`,
        [
          d.title !== undefined, d.title !== undefined ? sanitizeText(d.title) : null,
          d.description !== undefined, d.description !== undefined ? sanitizeText(d.description) : null,
          d.deliverables_note !== undefined, d.deliverables_note !== undefined ? sanitizeText(d.deliverables_note) : null,
          d.due_date !== undefined, d.due_date ?? null,
          statusChanged, d.status || null, statusChanged && d.status === 'disetujui',
          req.params.milestoneId, req.params.id,
        ]
      );
      const milestone = updatedRes.rows[0];

      if (d.order_index !== undefined) {
        const orderRes = await client.query(
          `SELECT id FROM milestones
           WHERE project_id = $1 AND archived_at IS NULL
           ORDER BY order_index, created_at
           FOR UPDATE`,
          [req.params.id]
        );
        if (d.order_index > orderRes.rows.length) {
          const err = new Error('Urutan tahap melebihi jumlah tahap yang tersedia.');
          err.statusCode = 400;
          throw err;
        }
        const ids = orderRes.rows.map((row) => row.id);
        const oldIndex = ids.indexOf(req.params.milestoneId);
        ids.splice(oldIndex, 1);
        ids.splice(d.order_index - 1, 0, req.params.milestoneId);
        for (let index = 0; index < ids.length; index += 1) {
          await client.query('UPDATE milestones SET order_index = $1 WHERE id = $2', [index + 1, ids[index]]);
        }
      }

      if (statusChanged) {
        await client.query(
          `INSERT INTO milestone_status_history
            (project_id, milestone_id, changed_by, from_status, to_status, change_source, reason, is_override)
           VALUES ($1,$2,$3,$4,$5,'admin',$6,$7)`,
          [
            req.params.id,
            milestone.id,
            req.user.id,
            current.status,
            d.status,
            d.reason || null,
            isOverride,
          ]
        );
        await client.query(
          `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, user_agent, details)
           VALUES ($1,'milestone.status_changed','milestone',$2,$3,$4,$5::jsonb)`,
          [
            req.user.id,
            milestone.id,
            req.ip,
            req.get('user-agent') || '',
            JSON.stringify({ projectId: req.params.id, from: current.status, to: d.status, reason: d.reason || null, isOverride }),
          ]
        );
      }

      const state = await recalculateProjectState(client, req.params.id);
      const latestMilestoneRes = await client.query('SELECT * FROM milestones WHERE id = $1', [milestone.id]);
      if (d.status === 'menunggu_persetujuan' && statusChanged) {
        const projRes = await client.query(
          `SELECT p.title AS project_title, u.id, u.name, u.email, u.phone
           FROM projects p JOIN users u ON u.id = p.client_id WHERE p.id = $1`,
          [req.params.id]
        );
        notification = { info: projRes.rows[0], milestone: latestMilestoneRes.rows[0] };
      }
      return { milestone: latestMilestoneRes.rows[0], state };
    });
    if (!result) return res.status(404).json({ error: 'Tahap tidak ditemukan.' });

    if (notification?.info) {
      const { info, milestone } = notification;
      await notifyUser({
        user: info,
        subject: `Milestone Siap Ditinjau: ${milestone.title}`,
        message: `Halo ${info.name},\n\nHasil pengerjaan milestone "${milestone.title}" pada proyek "${info.project_title}" telah dikirim tim kami dan siap Anda tinjau.\nSilakan setujui atau kirim catatan revisi melalui Portal Klien: ${env.frontendUrl}/portal/proyek/${req.params.id}`,
        eventType: 'milestone_ready_for_review',
      });
    }
    if (result.state.completedNow) {
      await notifyProjectCompleted(result.state.project);
    }

    res.json({ milestone: result.milestone, project: result.state.project, progress: result.state.progress });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/milestones/:milestoneId', requireAuth, requireRoles('owner', 'admin', 'pm'), async (req, res, next) => {
  try {
    const schema = z.object({
      confirm_archive: z.boolean().optional().default(false),
      reason: z.string().trim().min(10).max(1000).optional(),
    }).strict();
    const { confirm_archive: confirmArchive, reason } = schema.parse(req.body || {});

    const result = await withTransaction(async (client) => {
      const project = await lockProjectWorkflow(client, req.params.id);
      if (!project) return { missing: true };
      if (['selesai', 'dibatalkan'].includes(project.status)) {
        const err = new Error('Tahap pada proyek selesai atau dibatalkan tidak dapat diarsipkan.');
        err.statusCode = 409;
        throw err;
      }
      const milestoneRes = await client.query(
        `SELECT * FROM milestones
         WHERE id = $1 AND project_id = $2 AND archived_at IS NULL
         FOR UPDATE`,
        [req.params.milestoneId, req.params.id]
      );
      const milestone = milestoneRes.rows[0];
      if (!milestone) return { missing: true };

      const refsRes = await client.query(
        `SELECT
           EXISTS(SELECT 1 FROM project_files WHERE milestone_id = $1) AS has_files,
           EXISTS(SELECT 1 FROM tickets WHERE milestone_id = $1) AS has_tickets,
           EXISTS(
             SELECT 1 FROM invoices i
             WHERE i.project_id = p.id
               AND i.invoice_type IN ('dp','paket','termin','pelunasan')
               AND (
                 (i.invoice_type IN ('dp','paket') AND $2::int = 1) OR
                 (i.invoice_type = 'termin' AND $2::int = CASE
                   WHEN (SELECT COUNT(*) FROM milestones active
                         WHERE active.project_id = p.id AND active.archived_at IS NULL) >= 3
                   THEN (SELECT COUNT(*)::int FROM milestones active
                         WHERE active.project_id = p.id AND active.archived_at IS NULL) - 1
                   ELSE 1
                 END) OR
                 (i.invoice_type = 'pelunasan' AND $2::int = (
                   SELECT COUNT(*)::int FROM milestones active
                   WHERE active.project_id = p.id AND active.archived_at IS NULL
                 ))
               )
           ) AS has_payment_reference
         FROM projects p WHERE p.id = $3`,
        [milestone.id, milestone.order_index, req.params.id]
      );
      const refs = refsRes.rows[0];
      const protectedStage =
        milestone.status === 'disetujui' ||
        refs.has_files ||
        refs.has_tickets ||
        refs.has_payment_reference;
      if (protectedStage) {
        if (req.user.role !== 'owner') {
          return { forbidden: 'Tahap yang disetujui, terkait tagihan, atau memiliki file/tiket hanya dapat diarsipkan oleh Owner.' };
        }
        if (!confirmArchive || !reason) {
          return { confirmationRequired: true };
        }
      }

      await client.query(
        `UPDATE milestones
         SET archived_at = NOW(), archived_by = $1, archive_reason = $2, updated_at = NOW()
         WHERE id = $3`,
        [req.user.id, reason ? sanitizeText(reason) : null, milestone.id]
      );
      const activeMilestones = await client.query(
        `SELECT id FROM milestones
         WHERE project_id = $1 AND archived_at IS NULL
         ORDER BY order_index, created_at
         FOR UPDATE`,
        [req.params.id]
      );
      for (let index = 0; index < activeMilestones.rows.length; index += 1) {
        await client.query(
          'UPDATE milestones SET order_index = $1 WHERE id = $2',
          [index + 1, activeMilestones.rows[index].id]
        );
      }
      await client.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, user_agent, details)
         VALUES ($1,'milestone.archived','milestone',$2,$3,$4,$5::jsonb)`,
        [
          req.user.id,
          milestone.id,
          req.ip,
          req.get('user-agent') || '',
          JSON.stringify({ projectId: req.params.id, reason: reason || null, protected: protectedStage }),
        ]
      );
      const state = await recalculateProjectState(client, req.params.id);
      return { state, milestone };
    });

    if (result.missing) return res.status(404).json({ error: 'Tahap tidak ditemukan.' });
    if (result.forbidden) return res.status(403).json({ error: result.forbidden });
    if (result.confirmationRequired) {
      return res.status(400).json({ error: 'Arsip tahap yang disetujui, terkait tagihan, atau memiliki file/tiket memerlukan konfirmasi Owner dan alasan minimal 10 karakter.' });
    }
    res.json({ message: 'Tahap berhasil diarsipkan dan riwayatnya tetap tersimpan.', project: result.state.project });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:id/milestones/:milestoneId/review — Client Approves or Requests Revision (F-15)
router.post('/:id/milestones/:milestoneId/review', requireAuth, async (req, res, next) => {
  try {
    const access = await ensureProjectAccess(req.params.id, req.user);
    if (access.error) return res.status(access.status).json({ error: access.error });
    if (isStaffRole(req.user.role) || access.project.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Persetujuan tahap hanya dapat diberikan oleh klien melalui Portal Klien.' });
    }

    const schema = z.object({
      decision: z.enum(['approve', 'request_revision']),
      feedback: z.string().max(3000).optional().default(''),
    });
    const { decision, feedback } = schema.parse(req.body);

    if (decision === 'request_revision' && feedback.trim().length < 5) {
      return res.status(400).json({ error: 'Mohon tuliskan catatan revisi minimal 5 karakter agar tim dapat menindaklanjuti.' });
    }

    const nextStatus = decision === 'approve' ? 'disetujui' : 'revisi_diminta';
    const result = await withTransaction(async (client) => {
      const project = await lockProjectWorkflow(client, req.params.id);
      if (!project) return null;
      if (project.client_id !== req.user.id) {
        const err = new Error('Persetujuan tahap hanya dapat diberikan oleh pemilik proyek.');
        err.statusCode = 403;
        throw err;
      }
      if (['selesai', 'dibatalkan'].includes(project.status)) {
        const err = new Error('Proyek yang selesai atau dibatalkan tidak menerima keputusan tahap baru.');
        err.statusCode = 409;
        throw err;
      }
      const currentRes = await client.query(
        `SELECT * FROM milestones
         WHERE id = $1 AND project_id = $2 AND archived_at IS NULL
         FOR UPDATE`,
        [req.params.milestoneId, req.params.id]
      );
      const current = currentRes.rows[0];
      if (!current) return null;
      if (current.status !== 'menunggu_persetujuan') {
        const err = new Error('Tahap ini belum menunggu persetujuan klien atau sudah diputuskan.');
        err.statusCode = 409;
        throw err;
      }

      const updated = await client.query(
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
      await client.query(
        `INSERT INTO milestone_status_history
          (project_id, milestone_id, changed_by, from_status, to_status, change_source, reason)
         VALUES ($1,$2,$3,$4,$5,'client',$6)`,
        [req.params.id, milestone.id, req.user.id, current.status, nextStatus, sanitizeText(feedback) || null]
      );
      const state = await recalculateProjectState(client, req.params.id);
      return { milestone, state };
    });
    if (!result) return res.status(404).json({ error: 'Tahap tidak ditemukan.' });
    const { milestone, state } = result;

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
    if (state.completedNow) {
      await notifyProjectCompleted(state.project, req.user);
    }

    res.json({
      message:
        decision === 'approve'
          ? 'Milestone berhasil disetujui! Progres proyek telah diperbarui.'
          : 'Permintaan revisi telah dicatat dan diteruskan ke Project Manager.',
      milestone,
      project: state.project,
      progress: state.progress,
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
