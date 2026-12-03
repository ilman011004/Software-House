import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { env } from '../../config/env.js';
import { optionalAuth, requireAuth, requireRoles, setAuthCookies, signAuthToken } from '../../middleware/auth.js';
import { publicSubmitLimiter } from '../../middleware/rateLimiter.js';
import { uploadMiddleware } from '../../middleware/upload.js';
import { recordAuditLog } from '../../middleware/audit.js';
import { formatDateID, formatIDR, generateCode, generateReferralCode, sanitizeText } from '../../utils/formatters.js';
import { getSiteSettings } from '../../utils/siteSettings.js';
import { buildProposalPaymentSchedule } from '../../utils/paymentSchedule.js';
import { calculatePaymentSplit, estimateProjectPricing, getAvailableFeatureAddons } from '../../utils/pricingEstimator.js';
import { generateContractPdf } from '../../utils/pdfGenerator.js';
import { notifyUser, sendEmail } from '../notifications/service.js';

const router = Router();
const SALES_PIPELINE_ROLES = ['owner', 'admin', 'sales', 'pm'];

// =========================
// BRIEF & ESTIMATOR (F-04, F-05)
// =========================

router.get('/estimator-options', (_req, res) => {
  res.json({ features: getAvailableFeatureAddons() });
});

router.post('/estimate', (req, res, next) => {
  try {
    const schema = z.object({
      service_category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']).default('website'),
      sub_type: z.string().optional().default('default'),
      features: z.array(z.string()).optional().default([]),
      urgency: z.enum(['fleksibel', 'standar', 'cepat', 'mendesak']).optional().default('standar'),
      persona: z.enum(['umkm', 'startup', 'enterprise']).optional().default('umkm'),
    });
    const input = schema.parse(req.body);
    const estimate = estimateProjectPricing({
      serviceCategory: input.service_category,
      subType: input.sub_type,
      features: input.features,
      urgency: input.urgency,
      persona: input.persona,
    });
    res.json({ estimate });
  } catch (err) {
    next(err);
  }
});

// POST /api/leads/brief (F-04 + F-05 + optional attachment — WAJIB login agar pesanan terhubung ke akun pembeli)
router.post('/brief', publicSubmitLimiter, requireAuth, uploadMiddleware.single('attachment'), async (req, res, next) => {
  try {
    const featuresParsed =
      typeof req.body.features_selected === 'string'
        ? JSON.parse(req.body.features_selected || '[]')
        : Array.isArray(req.body.features_selected)
        ? req.body.features_selected
        : [];

    const schema = z.object({
      name: z.string().min(2, 'Nama wajib diisi').max(150),
      email: z.string().email('Email tidak valid'),
      phone: z.string().min(8, 'Nomor WhatsApp wajib diisi').max(40),
      company_name: z.string().min(2, 'Nama PT / Usaha wajib diisi').max(180),
      business_field: z.string().max(120).optional().default(''),
      city: z.string().max(120).optional().default(''),
      desired_domain: z.string().max(180).optional().default(''),
      package_slug: z.string().max(120).optional().default(''),
      persona: z.enum(['umkm', 'startup', 'enterprise']).default('umkm'),
      service_category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']),
      sub_type: z.string().optional().default('default'),
      urgency: z.enum(['fleksibel', 'standar', 'cepat', 'mendesak']).optional().default('standar'),
      project_title: z.string().min(4, 'Judul proyek minimal 4 karakter').max(220),
      requirements: z.string().min(10, 'Jelaskan kebutuhan Anda minimal 10 karakter').max(5000),
      budget_range: z.string().max(100).optional().default(''),
      target_deadline: z.string().max(100).optional().default(''),
      payment_preference: z.enum(['dp', 'lunas']).optional().default('dp'),
      referral_code_used: z.string().max(32).optional().default(''),
      pdp_consent: z.union([z.literal(true), z.literal('true')]),
    });

    const d = schema.parse(req.body);
    const estimate = estimateProjectPricing({
      serviceCategory: d.service_category,
      subType: d.sub_type,
      features: featuresParsed,
      urgency: d.urgency,
      persona: d.persona,
    });

    const leadCode = generateCode('ORD');
    const attachmentPath = req.file ? `uploads/${req.file.filename}` : null;
    const attachmentName = req.file ? req.file.originalname : null;

    const inserted = await query(
      `INSERT INTO leads (
        lead_code, user_id, name, email, phone, company_name, business_field, city, desired_domain, package_slug, persona,
        service_category, project_title, requirements, features_selected,
        budget_range, target_deadline, estimated_min_price, estimated_max_price,
        attachment_path, attachment_name, referral_code_used, payment_preference, pdp_consent_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,NOW())
      RETURNING *`,
      [
        leadCode,
        req.user?.id || null,
        sanitizeText(d.name),
        d.email.trim().toLowerCase(),
        sanitizeText(d.phone),
        sanitizeText(d.company_name),
        sanitizeText(d.business_field),
        sanitizeText(d.city),
        sanitizeText(d.desired_domain),
        sanitizeText(d.package_slug),
        d.persona,
        d.service_category,
        sanitizeText(d.project_title),
        sanitizeText(d.requirements),
        JSON.stringify(featuresParsed),
        sanitizeText(d.budget_range),
        sanitizeText(d.target_deadline),
        estimate.minPrice,
        estimate.maxPrice,
        attachmentPath,
        attachmentName,
        sanitizeText(d.referral_code_used),
        d.payment_preference,
      ]
    );

    const lead = inserted.rows[0];

    // Sinkronkan biodata perusahaan & telepon ke profil akun jika user sedang login
    if (req.user?.id) {
      await query(
        `UPDATE users
         SET company_name = COALESCE(NULLIF(company_name, ''), $1),
             phone = COALESCE(NULLIF(phone, ''), $2),
             updated_at = NOW()
         WHERE id = $3`,
        [sanitizeText(d.company_name), sanitizeText(d.phone), req.user.id]
      );
    }

    // Notify client + sales team
    await notifyUser({
      user: { id: req.user?.id, email: lead.email, phone: lead.phone },
      subject: `Brief Proyek Diterima (${lead.lead_code}) — ${env.appName}`,
      message: `Halo ${lead.name},\n\nTerima kasih telah mengirim brief untuk "${lead.project_title}".\nEstimasi awal otomatis: ${formatIDR(estimate.minPrice)} – ${formatIDR(estimate.maxPrice)} (sekitar ${estimate.estimatedDays} hari kerja).\nTim kami akan menghubungi Anda maksimal 1 hari kerja untuk diskusi dan penyusunan penawaran resmi.`,
      whatsappMessage: `[${env.appName}] Halo ${lead.name}, brief proyek "${lead.project_title}" (${lead.lead_code}) sudah kami terima. Estimasi awal: ${formatIDR(estimate.minPrice)} - ${formatIDR(estimate.maxPrice)}. Tim kami segera menghubungi Anda.`,
      eventType: 'lead_brief_submitted',
      metadata: { leadId: lead.id, leadCode },
    });

    const site = await getSiteSettings();
    await sendEmail({
      to: site.sales_email || site.email,
      subject: `[Lead Baru ${leadCode}] ${lead.project_title} (${lead.persona.toUpperCase()})`,
      text: `Lead baru dari ${lead.name} (${lead.company_name || '-'}, ${lead.phone}).\nEstimasi: ${formatIDR(estimate.minPrice)} - ${formatIDR(estimate.maxPrice)}.\nBuka dasbor admin: ${env.frontendUrl}/admin/leads`,
      eventType: 'admin_new_lead',
    });

    res.status(201).json({
      message: 'Pesanan & biodata usaha Anda berhasil dikirim. Tim kami akan segera menghubungi Anda atau mengirim penawaran resmi di halaman Profil Anda.',
      lead,
      estimate,
    });
  } catch (err) {
    next(err);
  }
});

// =========================
// ADMIN LEADS PIPELINE (F-17)
// =========================

router.get('/admin/leads', requireAuth, requireRoles(...SALES_PIPELINE_ROLES), async (req, res, next) => {
  try {
    const { status } = req.query;
    const params = [];
    let where = '';
    if (status && status !== 'all') {
      params.push(status);
      where = 'WHERE l.status = $1';
    }
    const result = await query(
      `SELECT l.*, u.name AS assigned_name
       FROM leads l
       LEFT JOIN users u ON u.id = l.assigned_to
       ${where}
       ORDER BY l.created_at DESC`,
      params
    );
    res.json({ leads: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/leads/:id', requireAuth, requireRoles(...SALES_PIPELINE_ROLES), async (req, res, next) => {
  try {
    const result = await query(
      `SELECT l.*, u.name AS assigned_name
       FROM leads l
       LEFT JOIN users u ON u.id = l.assigned_to
       WHERE l.id = $1`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    res.json({ lead: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/leads/:id', requireAuth, requireRoles(...SALES_PIPELINE_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['baru', 'dihubungi', 'penawaran', 'menang', 'kalah']).optional(),
      assigned_to: z.string().uuid().nullable().optional(),
      internal_notes: z.string().max(3000).optional(),
    });
    const d = schema.parse(req.body);
    const updated = await query(
      `UPDATE leads
       SET status = COALESCE($1, status),
           assigned_to = COALESCE($2, assigned_to),
           internal_notes = COALESCE($3, internal_notes),
           updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [d.status || null, d.assigned_to !== undefined ? d.assigned_to : null, d.internal_notes !== undefined ? sanitizeText(d.internal_notes) : null, req.params.id]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Lead tidak ditemukan.' });
    res.json({ lead: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/leads/admin/leads/:id/attachment — Unduh lampiran brief secara aman (khusus staf)
router.get('/admin/leads/:id/attachment', requireAuth, requireRoles(...SALES_PIPELINE_ROLES), async (req, res, next) => {
  try {
    const leadRes = await query('SELECT attachment_path, attachment_name FROM leads WHERE id = $1', [req.params.id]);
    const lead = leadRes.rows[0];
    if (!lead || !lead.attachment_path) {
      return res.status(404).json({ error: 'Lampiran brief tidak ditemukan.' });
    }
    const fullPath = path.resolve(env.storageRoot, lead.attachment_path);
    if (!fullPath.startsWith(path.resolve(env.storageRoot)) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Berkas lampiran tidak tersedia di penyimpanan.' });
    }
    res.download(fullPath, lead.attachment_name || path.basename(fullPath));
  } catch (err) {
    next(err);
  }
});

// =========================
// PROPOSALS (F-08, F-09, F-10)
// =========================

// Admin: list proposals
router.get('/admin/proposals', requireAuth, requireRoles(...SALES_PIPELINE_ROLES), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT p.*, l.lead_code, u.name AS created_by_name
       FROM proposals p
       LEFT JOIN leads l ON l.id = p.lead_id
       LEFT JOIN users u ON u.id = p.created_by
       ORDER BY p.created_at DESC`
    );
    res.json({ proposals: result.rows });
  } catch (err) {
    next(err);
  }
});

// Client: list own brief/order submissions (tampil di Profil Saya)
router.get('/my-leads', requireAuth, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM leads
       WHERE user_id = $1 OR LOWER(email) = LOWER($2)
       ORDER BY created_at DESC`,
      [req.user.id, req.user.email]
    );
    res.json({ leads: result.rows });
  } catch (err) {
    next(err);
  }
});

// Client: list own proposals
router.get('/my-proposals', requireAuth, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM proposals
       WHERE client_id = $1 OR LOWER(client_email) = LOWER($2)
       ORDER BY created_at DESC`,
      [req.user.id, req.user.email]
    );
    res.json({ proposals: result.rows });
  } catch (err) {
    next(err);
  }
});

// Admin: create proposal & send link to client (F-08)
router.post('/admin/proposals', requireAuth, requireRoles(...SALES_PIPELINE_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      lead_id: z.string().uuid().nullable().optional(),
      client_name: z.string().min(2).max(150),
      client_email: z.string().email(),
      client_company: z.string().max(180).optional().default(''),
      title: z.string().min(4).max(220),
      service_category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']).default('website'),
      scope_summary: z.string().min(10),
      deliverables: z.array(z.string().min(1)).min(1, 'Minimal 1 deliverable wajib diisi'),
      milestones_plan: z
        .array(
          z.object({
            title: z.string().min(2),
            description: z.string().optional().default(''),
            duration_days: z.coerce.number().int().positive().default(7),
            payment_percentage: z.coerce.number().int().min(0).max(100).default(0),
          })
        )
        .min(1, 'Minimal 1 milestone wajib diisi'),
      total_price: z.coerce.number().int().positive(),
      dp_percentage: z.coerce.number().int().min(10).max(100).default(40),
      termin_percentage: z.coerce.number().int().min(0).max(90).default(40),
      pelunasan_percentage: z.coerce.number().int().min(0).max(90).default(20),
      duration_days: z.coerce.number().int().positive().default(30),
      valid_days: z.coerce.number().int().positive().default(14),
    });

    const d = schema.parse(req.body);
    if (d.dp_percentage + d.termin_percentage + d.pelunasan_percentage !== 100) {
      return res.status(400).json({ error: 'Total persentase DP + Termin + Pelunasan harus tepat 100%.' });
    }

    const proposalNumber = generateCode('PNW');
    const shareToken = crypto.randomBytes(18).toString('hex');
    const normalizedEmail = d.client_email.trim().toLowerCase();

    const userRes = await query('SELECT id, phone FROM users WHERE LOWER(email) = $1', [normalizedEmail]);
    const clientUser = userRes.rows[0] || null;

    const inserted = await query(
      `INSERT INTO proposals (
        proposal_number, share_token, lead_id, client_id, client_name, client_email, client_company,
        created_by, title, service_category, scope_summary, deliverables, milestones_plan,
        total_price, dp_percentage, termin_percentage, pelunasan_percentage, duration_days, valid_until, status
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18, CURRENT_DATE + ($19 || ' days')::interval, 'terkirim'
      ) RETURNING *`,
      [
        proposalNumber,
        shareToken,
        d.lead_id || null,
        clientUser?.id || null,
        sanitizeText(d.client_name),
        normalizedEmail,
        sanitizeText(d.client_company),
        req.user.id,
        sanitizeText(d.title),
        d.service_category,
        sanitizeText(d.scope_summary),
        JSON.stringify(d.deliverables.map(sanitizeText)),
        JSON.stringify(d.milestones_plan),
        d.total_price,
        d.dp_percentage,
        d.termin_percentage,
        d.pelunasan_percentage,
        d.duration_days,
        String(d.valid_days),
      ]
    );

    const proposal = inserted.rows[0];
    if (d.lead_id) {
      await query("UPDATE leads SET status = 'penawaran', updated_at = NOW() WHERE id = $1", [d.lead_id]);
    }

    const shareUrl = `${env.frontendUrl}/penawaran/${proposal.share_token}`;
    await notifyUser({
      user: { id: clientUser?.id, email: normalizedEmail, phone: clientUser?.phone },
      subject: `Penawaran Resmi ${proposal.proposal_number} — ${proposal.title}`,
      message: `Halo ${proposal.client_name},\n\nPenawaran resmi untuk proyek "${proposal.title}" sebesar ${formatIDR(proposal.total_price)} telah siap.\nLihat rincian lingkup, milestone, dan setujui secara online di:\n${shareUrl}`,
      whatsappMessage: `[${env.appName}] Halo ${proposal.client_name}, penawaran ${proposal.proposal_number} (${formatIDR(proposal.total_price)}) siap ditinjau di: ${shareUrl}`,
      eventType: 'proposal_sent',
      metadata: { proposalId: proposal.id, shareUrl },
    });

    await recordAuditLog({ userId: req.user.id, action: 'proposal.created', entityType: 'proposal', entityId: proposal.id, req });
    res.status(201).json({ proposal, shareUrl });
  } catch (err) {
    next(err);
  }
});

// Admin: edit proposal (selama belum disetujui klien)
router.put('/admin/proposals/:id', requireAuth, requireRoles(...SALES_PIPELINE_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(4).max(220),
      scope_summary: z.string().min(10),
      deliverables: z.array(z.string().min(1)).min(1),
      milestones_plan: z
        .array(
          z.object({
            title: z.string().min(2),
            description: z.string().optional().default(''),
            duration_days: z.coerce.number().int().positive().default(7),
            payment_percentage: z.coerce.number().int().min(0).max(100).default(0),
          })
        )
        .min(1),
      total_price: z.coerce.number().int().positive(),
      dp_percentage: z.coerce.number().int().min(10).max(100).default(40),
      termin_percentage: z.coerce.number().int().min(0).max(90).default(40),
      pelunasan_percentage: z.coerce.number().int().min(0).max(90).default(20),
      duration_days: z.coerce.number().int().positive().default(30),
    });
    const d = schema.parse(req.body);
    if (d.dp_percentage + d.termin_percentage + d.pelunasan_percentage !== 100) {
      return res.status(400).json({ error: 'Total persentase DP + Termin + Pelunasan harus tepat 100%.' });
    }

    const updated = await query(
      `UPDATE proposals
       SET title=$1, scope_summary=$2, deliverables=$3, milestones_plan=$4,
           total_price=$5, dp_percentage=$6, termin_percentage=$7, pelunasan_percentage=$8,
           duration_days=$9, status='terkirim', updated_at=NOW()
       WHERE id=$10 AND status != 'disetujui' RETURNING *`,
      [
        sanitizeText(d.title),
        sanitizeText(d.scope_summary),
        JSON.stringify(d.deliverables.map(sanitizeText)),
        JSON.stringify(d.milestones_plan),
        d.total_price,
        d.dp_percentage,
        d.termin_percentage,
        d.pelunasan_percentage,
        d.duration_days,
        req.params.id,
      ]
    );
    if (!updated.rows[0]) {
      return res.status(400).json({ error: 'Penawaran tidak ditemukan atau sudah disetujui sehingga tidak bisa diubah.' });
    }
    res.json({ proposal: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin: delete proposal (selama belum disetujui)
router.delete('/admin/proposals/:id', requireAuth, requireRoles(...SALES_PIPELINE_ROLES), async (req, res, next) => {
  try {
    const deleted = await query("DELETE FROM proposals WHERE id = $1 AND status != 'disetujui' RETURNING id", [req.params.id]);
    if (!deleted.rows[0]) {
      return res.status(400).json({ error: 'Penawaran tidak ditemukan atau sudah disetujui.' });
    }
    res.json({ message: 'Penawaran berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// Public / Client view proposal by share token (F-09)
router.get('/proposals/view/:token', optionalAuth, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM proposals WHERE share_token = $1', [req.params.token]);
    const proposal = result.rows[0];
    if (!proposal) return res.status(404).json({ error: 'Tautan penawaran tidak ditemukan.' });

    const paymentSplit = calculatePaymentSplit(
      proposal.total_price,
      proposal.dp_percentage,
      proposal.termin_percentage,
      proposal.pelunasan_percentage
    );

    const scheduleBaseDate = proposal.approved_at ? new Date(proposal.approved_at) : new Date();
    const isProposalFullUpfront = Number(proposal.dp_percentage) >= 100;
    const dpOptionPct = isProposalFullUpfront ? 50 : Number(proposal.dp_percentage);
    const terminOptionPct = isProposalFullUpfront ? 0 : Number(proposal.termin_percentage);
    const pelunasanOptionPct = isProposalFullUpfront ? 50 : Number(proposal.pelunasan_percentage);

    const dpSchedule = buildProposalPaymentSchedule({
      totalPrice: proposal.total_price,
      dpPercentage: dpOptionPct,
      terminPercentage: terminOptionPct,
      pelunasanPercentage: pelunasanOptionPct,
      milestonesPlan: proposal.milestones_plan,
      durationDays: proposal.duration_days,
      baseDate: scheduleBaseDate,
    });

    const lunasSchedule = buildProposalPaymentSchedule({
      totalPrice: proposal.total_price,
      dpPercentage: 100,
      terminPercentage: 0,
      pelunasanPercentage: 0,
      milestonesPlan: proposal.milestones_plan,
      durationDays: proposal.duration_days,
      baseDate: scheduleBaseDate,
    });

    const activeSchedule = isProposalFullUpfront ? lunasSchedule : dpSchedule;

    // Also return associated project/contract/invoice if already approved
    let project = null;
    let contract = null;
    let dpInvoice = null;
    if (proposal.status === 'disetujui') {
      const projRes = await query('SELECT id, project_code, title, status FROM projects WHERE proposal_id = $1', [proposal.id]);
      project = projRes.rows[0] || null;
      if (project) {
        const [contRes, invRes] = await Promise.all([
          query('SELECT id, contract_number, signed_at FROM contracts WHERE project_id = $1', [project.id]),
          query("SELECT id, invoice_number, order_id, invoice_type, amount, status, due_date FROM invoices WHERE project_id = $1 AND invoice_type IN ('dp', 'paket') ORDER BY created_at DESC LIMIT 1", [project.id]),
        ]);
        contract = contRes.rows[0] || null;
        dpInvoice = invRes.rows[0] || null;
      }
    }

    res.json({
      proposal,
      paymentSplit,
      activeSchedule,
      dpSchedule,
      lunasSchedule,
      project,
      contract,
      dpInvoice,
    });
  } catch (err) {
    next(err);
  }
});

// Client approves proposal online -> AUTO generates Project, Milestones, PDF Contract (F-10), and DP or Lunas Invoice!
router.post('/proposals/:token/approve', optionalAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      signer_name: z.string().min(2, 'Nama penyetuju wajib diisi').max(150),
      agree_terms: z.literal(true, {
        errorMap: () => ({ message: 'Anda wajib menyetujui syarat kontrak & skema pembayaran.' }),
      }),
      payment_mode: z.enum(['dp', 'lunas']).optional(),
    });
    const { signer_name, payment_mode } = schema.parse(req.body);

    const output = await withTransaction(async (client) => {
      const propRes = await client.query('SELECT * FROM proposals WHERE share_token = $1 FOR UPDATE', [req.params.token]);
      const proposal = propRes.rows[0];
      if (!proposal) {
        const err = new Error('Penawaran tidak ditemukan.');
        err.statusCode = 404;
        throw err;
      }
      if (proposal.status === 'disetujui') {
        const err = new Error('Penawaran ini sudah disetujui sebelumnya.');
        err.statusCode = 409;
        throw err;
      }
      if (proposal.status === 'ditolak' || proposal.status === 'kedaluwarsa') {
        const err = new Error('Penawaran ini sudah tidak berlaku.');
        err.statusCode = 400;
        throw err;
      }

      // Ensure client user account exists so portal, contract, and invoices are owned properly
      let clientUser = null;
      let isNewlyProvisioned = false;
      let activationResetToken = null;
      if (req.user && req.user.role === 'client') {
        clientUser = req.user;
      } else if (proposal.client_id) {
        const uRes = await client.query('SELECT * FROM users WHERE id = $1', [proposal.client_id]);
        clientUser = uRes.rows[0];
      } else {
        const uRes = await client.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [proposal.client_email]);
        if (uRes.rows[0]) {
          clientUser = uRes.rows[0];
        } else {
          const tempPass = await bcrypt.hash(crypto.randomBytes(12).toString('hex'), 10);
          activationResetToken = crypto.randomBytes(24).toString('hex');
          const resetHash = crypto.createHash('sha256').update(activationResetToken).digest('hex');
          const createdUser = await client.query(
            `INSERT INTO users (name, email, company_name, password_hash, role, pdp_consent_at, referral_code, reset_token_hash, reset_token_expires_at)
             VALUES ($1, $2, $3, $4, 'client', NOW(), $5, $6, NOW() + INTERVAL '7 days') RETURNING *`,
            [
              sanitizeText(signer_name),
              proposal.client_email.toLowerCase(),
              proposal.client_company || '',
              tempPass,
              generateReferralCode(signer_name),
              resetHash,
            ]
          );
          clientUser = createdUser.rows[0];
          isNewlyProvisioned = true;
        }
      }

      const approvedAt = new Date();
      const approvedIp = req.ip || req.headers['x-forwarded-for'] || 'unknown';
      const approvedUa = req.headers['user-agent'] || '';

      // Tentukan skema bayar final berdasarkan pilihan klien (DP vs Langsung Lunas 100%)
      let finalDpPct = Number(proposal.dp_percentage ?? 40);
      let finalTerminPct = Number(proposal.termin_percentage ?? 40);
      let finalPelunasanPct = Number(proposal.pelunasan_percentage ?? 20);

      if (payment_mode === 'lunas') {
        finalDpPct = 100;
        finalTerminPct = 0;
        finalPelunasanPct = 0;
      } else if (payment_mode === 'dp' && finalDpPct >= 100) {
        finalDpPct = 50;
        finalTerminPct = 0;
        finalPelunasanPct = 50;
      }

      const isFullUpfront = finalDpPct >= 100;
      const effectiveProposal = {
        ...proposal,
        dp_percentage: finalDpPct,
        termin_percentage: finalTerminPct,
        pelunasan_percentage: finalPelunasanPct,
      };

      // 1. Mark proposal approved & persist chosen payment split
      await client.query(
        `UPDATE proposals
         SET status = 'disetujui',
             client_id = $1,
             dp_percentage = $2,
             termin_percentage = $3,
             pelunasan_percentage = $4,
             approved_at = $5,
             approved_ip = $6,
             approved_user_agent = $7,
             updated_at = NOW()
         WHERE id = $8`,
        [clientUser.id, finalDpPct, finalTerminPct, finalPelunasanPct, approvedAt, approvedIp, approvedUa, proposal.id]
      );

      // Update associated lead status to 'menang'
      if (proposal.lead_id) {
        await client.query("UPDATE leads SET status = 'menang', updated_at = NOW() WHERE id = $1", [proposal.lead_id]);
      }

      // 2. Create Project (status: menunggu_dp — pengerjaan dimulai setelah pembayaran pertama lunas!)
      const projectCode = generateCode('PRJ');
      const targetEnd = new Date(Date.now() + Number(proposal.duration_days || 30) * 86400000);
      const projRes = await client.query(
        `INSERT INTO projects (project_code, proposal_id, client_id, title, category, description, total_value, status, progress_percent, target_end_date)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'menunggu_dp',0,$8) RETURNING *`,
        [
          projectCode,
          proposal.id,
          clientUser.id,
          proposal.title,
          proposal.service_category,
          proposal.scope_summary,
          proposal.total_price,
          targetEnd,
        ]
      );
      const project = projRes.rows[0];

      // 3. Create Milestones from proposal plan
      const plan = Array.isArray(proposal.milestones_plan) ? proposal.milestones_plan : [];
      let cumulativeDays = 0;
      for (let i = 0; i < plan.length; i++) {
        const m = plan[i];
        cumulativeDays += Number(m.duration_days || 7);
        const dueDate = new Date(Date.now() + cumulativeDays * 86400000);
        await client.query(
          `INSERT INTO milestones (project_id, order_index, title, description, due_date, status)
           VALUES ($1, $2, $3, $4, $5, 'belum_mulai')`,
          [project.id, i + 1, m.title, m.description || '', dueDate]
        );
      }

      // 4. Generate Contract PDF automatically (F-10)
      const contractNumber = generateCode('KTR');
      const pdfInfo = await generateContractPdf({
        contractNumber,
        proposal: effectiveProposal,
        client: {
          name: sanitizeText(signer_name),
          email: clientUser.email,
          phone: clientUser.phone,
          company_name: clientUser.company_name || proposal.client_company,
        },
        approvedAt,
        approvedIp,
      });

      const contractRes = await client.query(
        `INSERT INTO contracts (contract_number, proposal_id, project_id, client_id, pdf_path, signed_by_name, signed_at, signed_ip)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [contractNumber, proposal.id, project.id, clientUser.id, pdfInfo.relativePath, sanitizeText(signer_name), approvedAt, approvedIp]
      );

      // 5. Auto-issue First Invoice (DP atau Lunas 100%) ready for Midtrans payment
      const schedule = buildProposalPaymentSchedule({
        totalPrice: proposal.total_price,
        dpPercentage: finalDpPct,
        terminPercentage: finalTerminPct,
        pelunasanPercentage: finalPelunasanPct,
        milestonesPlan: proposal.milestones_plan,
        durationDays: proposal.duration_days,
        baseDate: approvedAt,
      });
      const firstAmount = isFullUpfront ? schedule.split.total : schedule.split.dp.amount;
      const invoiceType = isFullUpfront ? 'paket' : 'dp';
      const invoiceDesc = isFullUpfront
        ? `Pembayaran Lunas (100%) — ${proposal.title}`
        : `DP ${finalDpPct}% — ${proposal.title}`;
      const invoiceNumber = generateCode('INV');
      const orderId = `KRSA-${isFullUpfront ? 'LUNAS' : 'DP'}-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const dueDate = new Date(Date.now() + 7 * 86400000);

      const invRes = await client.query(
        `INSERT INTO invoices (invoice_number, order_id, project_id, client_id, invoice_type, description, amount, status, due_date, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'belum_dibayar',$8,$8) RETURNING *`,
        [
          invoiceNumber,
          orderId,
          project.id,
          clientUser.id,
          invoiceType,
          invoiceDesc,
          firstAmount,
          dueDate,
        ]
      );

      // 6. Hitung Komisi Referral secara dinamis dari site_settings.referral_commission_percent
      if (clientUser.referred_by_user_id) {
        const priorRef = await client.query('SELECT id FROM referrals WHERE referred_client_id = $1', [clientUser.id]);
        if (priorRef.rows.length === 0) {
          const siteSettings = await getSiteSettings(client);
          const commissionRate = Math.max(0, Math.min(50, Number(siteSettings.referral_commission_percent ?? 10)));
          if (commissionRate > 0) {
            const commissionAmount = Math.round((Number(proposal.total_price) * commissionRate) / 100);
            await client.query(
              `INSERT INTO referrals (referrer_user_id, referred_client_id, project_id, project_value, commission_rate, commission_amount, status)
               VALUES ($1,$2,$3,$4,$5,$6,'menunggu_pelunasan')`,
              [clientUser.referred_by_user_id, clientUser.id, project.id, proposal.total_price, commissionRate, commissionAmount]
            );
          }
        }
      }

      return {
        proposal: effectiveProposal,
        project,
        contract: contractRes.rows[0],
        dpInvoice: invRes.rows[0],
        clientUser,
        isFullUpfront,
        schedule,
        isNewlyProvisioned,
        activationResetToken,
      };
    });

    // If a brand new client account was just created on approval, log them in immediately so they can pay & download contract right away
    if (output.isNewlyProvisioned && !req.user) {
      const authToken = signAuthToken(output.clientUser);
      setAuthCookies(res, authToken);
    }

    const activationNote = output.activationResetToken
      ? `\n\nAkun Portal Klien Anda telah dibuat otomatis. Atur kata sandi permanen Anda di:\n${env.frontendUrl}/reset-password?token=${output.activationResetToken}`
      : '';

    const nextStage = output.schedule?.nextAfterFirst;
    const nextPaymentNote = output.isFullUpfront
      ? '\nSkema dipilih: Langsung Lunas 100% (tidak ada tagihan termin atau pelunasan lanjutan).'
      : nextStage
      ? `\nPembayaran berikutnya (${nextStage.label} sebesar ${formatIDR(nextStage.amount)}): ${nextStage.whenText} (estimasi ${formatDateID(nextStage.estimatedDate)}).`
      : '';

    const invoiceLabel = output.isFullUpfront ? 'Pembayaran Lunas (100%)' : `DP ${output.proposal.dp_percentage}%`;

    await notifyUser({
      user: output.clientUser,
      subject: `Kontrak ${output.contract.contract_number} & Invoice ${invoiceLabel} Siap Dibayar`,
      message: `Terima kasih telah menyetujui penawaran "${output.proposal.title}".\nDokumen Kontrak PDF telah tersimpan di Portal Klien.\nSilakan selesaikan pembayaran ${invoiceLabel} sebesar ${formatIDR(output.dpInvoice.amount)} melalui Midtrans (batas bayar ${formatDateID(output.dpInvoice.due_date)}) agar pengerjaan segera dimulai: ${env.frontendUrl}/profil?tab=tagihan${nextPaymentNote}${activationNote}`,
      eventType: 'proposal_approved',
      metadata: { projectId: output.project.id, contractId: output.contract.id, paymentMode: output.isFullUpfront ? 'lunas' : 'dp' },
    });

    await recordAuditLog({
      userId: output.clientUser.id,
      action: 'proposal.approved_contract_generated',
      entityType: 'proposal',
      entityId: output.proposal.id,
      req,
      details: { paymentMode: output.isFullUpfront ? 'lunas' : 'dp' },
    });

    res.json({
      message: output.isFullUpfront
        ? 'Penawaran disetujui dengan skema Lunas 100%! Kontrak PDF dan Invoice Pelunasan Penuh telah diterbitkan.'
        : `Penawaran disetujui dengan skema DP ${output.proposal.dp_percentage}%! Kontrak PDF dan Invoice DP telah diterbitkan.${nextStage ? ` Pembayaran berikutnya (${nextStage.shortLabel}) dijadwalkan sekitar ${formatDateID(nextStage.estimatedDate)}.` : ''}`,
      project: output.project,
      contract: output.contract,
      dpInvoice: output.dpInvoice,
      paymentSchedule: output.schedule,
      autoLoggedIn: Boolean(output.isNewlyProvisioned),
    });
  } catch (err) {
    next(err);
  }
});

// Client requests revision on proposal (F-09)
router.post('/proposals/:token/request-revision', optionalAuth, async (req, res, next) => {
  try {
    const { feedback } = z.object({ feedback: z.string().min(5, 'Tuliskan catatan perubahan yang diinginkan.') }).parse(req.body);
    const updated = await query(
      `UPDATE proposals
       SET status = 'revisi_diminta', client_feedback = $1, updated_at = NOW()
       WHERE share_token = $2 AND status IN ('terkirim', 'revisi_diminta')
       RETURNING *`,
      [sanitizeText(feedback), req.params.token]
    );
    if (!updated.rows[0]) {
      return res.status(404).json({ error: 'Penawaran tidak ditemukan atau tidak dapat direvisi.' });
    }
    const site = await getSiteSettings();
    await sendEmail({
      to: site.sales_email || site.email,
      subject: `[Revisi Penawaran] ${updated.rows[0].proposal_number}`,
      text: `Klien ${updated.rows[0].client_name} meminta penyesuaian penawaran:\n\n${feedback}`,
      eventType: 'proposal_revision_requested',
    });
    res.json({ message: 'Permintaan penyesuaian penawaran telah dikirim ke tim kami.', proposal: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
