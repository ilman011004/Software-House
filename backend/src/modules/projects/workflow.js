import { generateCode } from '../../utils/formatters.js';

const MILESTONE_PROGRESS = {
  belum_mulai: 0,
  dikerjakan: 50,
  menunggu_persetujuan: 75,
  revisi_diminta: 50,
  disetujui: 100,
};

const CATEGORY_MILESTONES = {
  website: [
    ['Kickoff & Pengumpulan Materi', 'Pengumpulan logo, teks, aset gambar, dan struktur halaman.'],
    ['Desain & Pengembangan Website', 'Pembuatan tampilan responsif dan fungsi sesuai lingkup penawaran.'],
    ['Review Klien, Revisi & Go-Live', 'Uji akhir, persetujuan klien, dan serah terima akses.'],
  ],
  mobile: [
    ['Kickoff & Rancangan Aplikasi', 'Penyelarasan alur, kebutuhan, dan rancangan aplikasi.'],
    ['Pengembangan Aplikasi & Backend', 'Pengerjaan fitur aplikasi dan layanan pendukung.'],
    ['Pengujian, Review & Rilis', 'Uji aplikasi, persetujuan klien, dan persiapan rilis.'],
  ],
  custom_system: [
    ['Discovery & Rancangan Sistem', 'Pemetaan proses bisnis, peran, dan rancangan modul.'],
    ['Pengembangan Modul & Integrasi', 'Pengerjaan modul sistem dan integrasi sesuai penawaran.'],
    ['UAT, Deploy & Serah Terima', 'Uji penerimaan, penerapan sistem, dan serah terima.'],
  ],
  uiux: [
    ['Riset & User Flow', 'Pemetaan kebutuhan pengguna dan alur utama.'],
    ['Desain Visual & Prototipe', 'Pembuatan desain antarmuka dan prototipe interaktif.'],
    ['Review & Handover', 'Persetujuan desain dan penyerahan aset.'],
  ],
  maintenance: [
    ['Onboarding & Pemeriksaan', 'Pemeriksaan layanan dan kebutuhan pemeliharaan.'],
    ['Pemeliharaan & Pemantauan', 'Pengerjaan dukungan dan pemantauan berkala.'],
    ['Laporan & Rekomendasi', 'Ringkasan pekerjaan dan rekomendasi lanjutan.'],
  ],
};

export function calculateMilestoneProgress(milestones) {
  if (!milestones.length) return 0;
  const total = milestones.reduce((sum, milestone) => sum + (MILESTONE_PROGRESS[milestone.status] ?? 0), 0);
  return Math.round(total / milestones.length);
}

export function isMilestoneStatusOverrideRequired(currentStatus, nextStatus) {
  return (
    nextStatus === 'disetujui' ||
    nextStatus === 'revisi_diminta' ||
    currentStatus === 'disetujui' ||
    currentStatus === 'menunggu_persetujuan'
  );
}

export function buildMilestonePlan(category, milestonesPlan, durationDays = 30) {
  if (Array.isArray(milestonesPlan) && milestonesPlan.length > 0) {
    return milestonesPlan.map((milestone) => ({
      title: String(milestone.title || '').trim(),
      description: String(milestone.description || ''),
      duration_days: Math.max(1, Number(milestone.duration_days || 7)),
    }));
  }

  const defaults = CATEGORY_MILESTONES[category] || CATEGORY_MILESTONES.website;
  const totalDays = Math.max(defaults.length, Number(durationDays || 30));
  const baseDays = Math.floor(totalDays / defaults.length);
  const remainder = totalDays % defaults.length;

  return defaults.map(([title, description], index) => ({
    title,
    description,
    duration_days: baseDays + (index < remainder ? 1 : 0),
  }));
}

export function canCompleteProject({ milestones, totalValue, paidAmount }) {
  return (
    milestones.length > 0 &&
    milestones.every((milestone) => milestone.status === 'disetujui') &&
    Number(totalValue) > 0 &&
    Number(paidAmount) >= Number(totalValue)
  );
}

export async function createProjectMilestones(client, projectId, category, milestonesPlan, durationDays, baseDate = new Date()) {
  const plan = buildMilestonePlan(category, milestonesPlan, durationDays);
  let cumulativeDays = 0;

  for (let index = 0; index < plan.length; index += 1) {
    const milestone = plan[index];
    cumulativeDays += milestone.duration_days;
    const dueDate = new Date(baseDate.getTime() + cumulativeDays * 86400000);
    await client.query(
      `INSERT INTO milestones (project_id, order_index, title, description, due_date, status)
       VALUES ($1,$2,$3,$4,$5,'belum_mulai')`,
      [projectId, index + 1, milestone.title, milestone.description, dueDate]
    );
  }
}

export async function lockProjectWorkflow(client, projectId) {
  const referenceRes = await client.query(
    `SELECT COALESCE(p.lead_id, pr.lead_id) AS related_lead_id
     FROM projects p
     LEFT JOIN proposals pr ON pr.id = p.proposal_id
     WHERE p.id = $1`,
    [projectId]
  );
  const relatedLeadId = referenceRes.rows[0]?.related_lead_id;
  if (!referenceRes.rows[0]) return null;
  if (relatedLeadId) {
    await client.query('SELECT id FROM leads WHERE id = $1 FOR UPDATE', [relatedLeadId]);
  }
  const projectRes = await client.query(
    `SELECT p.*, COALESCE(p.lead_id, pr.lead_id) AS related_lead_id
     FROM projects p
     LEFT JOIN proposals pr ON pr.id = p.proposal_id
     WHERE p.id = $1
     FOR UPDATE OF p`,
    [projectId]
  );
  return projectRes.rows[0] || null;
}

export async function ensureProjectForApprovedProposal(client, proposal, lead) {
  if (!proposal || proposal.status !== 'disetujui' || (lead && proposal.lead_id !== lead.id)) {
    const err = new Error('Proyek hanya dapat dibuat dari penawaran yang sudah disetujui.');
    err.statusCode = 400;
    throw err;
  }

  const existingRes = await client.query(
    `SELECT p.*, COALESCE(p.lead_id, linked_proposal.lead_id) AS related_lead_id
     FROM projects p
     LEFT JOIN proposals linked_proposal ON linked_proposal.id = p.proposal_id
     WHERE ($1::uuid IS NOT NULL AND (p.lead_id = $1 OR linked_proposal.lead_id = $1))
        OR p.proposal_id = $2
     ORDER BY CASE WHEN $1::uuid IS NOT NULL AND (p.lead_id = $1 OR linked_proposal.lead_id = $1) THEN 0 ELSE 1 END
     LIMIT 2
     FOR UPDATE OF p`,
    [lead?.id || null, proposal.id]
  );
  if (existingRes.rows.length > 1) {
    const err = new Error('Pesanan ini memiliki lebih dari satu proyek terkait. Pemetaan harus dibereskan sebelum transaksi dilanjutkan.');
    err.statusCode = 409;
    throw err;
  }
  if (existingRes.rows[0]) {
    const existing = existingRes.rows[0];
    if (lead && existing.related_lead_id && existing.related_lead_id !== lead.id) {
      const err = new Error('Penawaran ini sudah terhubung ke pesanan lain.');
      err.statusCode = 409;
      throw err;
    }
    if (lead && existing.related_lead_id === lead.id && existing.proposal_id !== proposal.id) {
      const err = new Error('Pesanan ini sudah memiliki proyek dari penawaran lain yang disetujui.');
      err.statusCode = 409;
      throw err;
    }
    if (!lead || existing.lead_id === lead.id) return existing;

    const linkedRes = await client.query(
      `UPDATE projects
       SET lead_id = $1, client_company = COALESCE(client_company, $2), updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [lead.id, lead.company_name || proposal.client_company || '', existing.id]
    );
    return linkedRes.rows[0];
  }

  const clientId = proposal.client_id || lead?.user_id;
  if (!clientId) {
    const err = new Error('Akun klien tidak ditemukan untuk membuat proyek dari penawaran.');
    err.statusCode = 400;
    throw err;
  }

  const targetEndDate = new Date(Date.now() + Number(proposal.duration_days || 30) * 86400000);
  const insertedRes = await client.query(
    `INSERT INTO projects (
      project_code, proposal_id, lead_id, client_id, client_company, title, category,
      description, total_value, status, progress_percent, target_end_date
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'menunggu_dp',0,$10)
    RETURNING *`,
    [
      generateCode('PRJ'),
      proposal.id,
      lead?.id || proposal.lead_id || null,
      clientId,
      lead?.company_name || proposal.client_company || '',
      proposal.title,
      proposal.service_category || lead?.service_category || 'website',
      proposal.scope_summary,
      proposal.total_price,
      targetEndDate,
    ]
  );
  const project = insertedRes.rows[0];
  await createProjectMilestones(
    client,
    project.id,
    project.category,
    proposal.milestones_plan,
    proposal.duration_days
  );
  return project;
}

export async function ensureProjectForApprovedOrder(
  client,
  lead,
  { totalValue, packageId = null, category = lead?.service_category } = {}
) {
  const value = Number(totalValue);
  if (!Number.isSafeInteger(value) || value <= 0) {
    const err = new Error('Nilai final yang disepakati wajib diisi sebelum pesanan disetujui.');
    err.statusCode = 400;
    throw err;
  }
  if (!lead?.user_id) {
    const err = new Error('Akun klien tidak ditemukan untuk membuat proyek dari pesanan.');
    err.statusCode = 409;
    throw err;
  }

  const existingRes = await client.query(
    `SELECT p.*, COALESCE(p.lead_id, linked_proposal.lead_id) AS related_lead_id
     FROM projects p
     LEFT JOIN proposals linked_proposal ON linked_proposal.id = p.proposal_id
     WHERE p.lead_id = $1 OR linked_proposal.lead_id = $1
     ORDER BY p.created_at
     LIMIT 2
     FOR UPDATE OF p`,
    [lead.id]
  );
  if (existingRes.rows.length > 1) {
    const err = new Error('Pesanan ini memiliki beberapa proyek terkait. Relasi perlu ditinjau sebelum proyek baru dibuat.');
    err.statusCode = 409;
    throw err;
  }
  if (existingRes.rows[0]) return existingRes.rows[0];

  const targetEndDate = new Date(Date.now() + 30 * 86400000);
  const insertedRes = await client.query(
    `INSERT INTO projects (
      project_code, package_id, lead_id, client_id, client_company, title, category,
      description, total_value, status, progress_percent, start_date, target_end_date
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'berjalan',0,CURRENT_DATE,$10)
    RETURNING *`,
    [
      generateCode('PRJ'),
      packageId,
      lead.id,
      lead.user_id,
      lead.company_name || '',
      lead.project_title,
      category || 'website',
      lead.requirements || '',
      value,
      targetEndDate,
    ]
  );
  const project = insertedRes.rows[0];
  await createProjectMilestones(client, project.id, project.category, [], 30);
  return project;
}

export async function startApprovedProject(client, projectId) {
  const project = await lockProjectWorkflow(client, projectId);
  if (!project) {
    const err = new Error('Proyek tidak ditemukan setelah pesanan disetujui.');
    err.statusCode = 404;
    throw err;
  }
  if (project.status === 'dibatalkan') {
    const err = new Error('Proyek yang sudah dibatalkan tidak dapat dimulai kembali.');
    err.statusCode = 409;
    throw err;
  }
  if (project.status === 'selesai') return project;

  const firstMilestoneRes = await client.query(
    `SELECT id, status FROM milestones
     WHERE project_id = $1 AND archived_at IS NULL
     ORDER BY order_index, created_at
     LIMIT 1
     FOR UPDATE`,
    [projectId]
  );
  if (!firstMilestoneRes.rows[0]) {
    const err = new Error('Proyek belum memiliki tahap aktif untuk dimulai.');
    err.statusCode = 409;
    throw err;
  }

  await client.query(
    `UPDATE projects
     SET start_date = COALESCE(start_date, CURRENT_DATE),
         status = 'berjalan',
         updated_at = NOW()
     WHERE id = $1`,
    [projectId]
  );

  const firstMilestone = firstMilestoneRes.rows[0];
  if (firstMilestone.status === 'belum_mulai') {
    await client.query(
      `UPDATE milestones SET status = 'dikerjakan', updated_at = NOW() WHERE id = $1`,
      [firstMilestone.id]
    );
    await client.query(
      `INSERT INTO milestone_status_history
        (project_id, milestone_id, from_status, to_status, change_source, reason)
       VALUES ($1,$2,'belum_mulai','dikerjakan','system','Pesanan disetujui; pengerjaan dimulai.')`,
      [projectId, firstMilestone.id]
    );
  }

  const state = await recalculateProjectState(client, projectId);
  return state.project;
}

export async function recalculateProjectState(client, projectId) {
  const project = await lockProjectWorkflow(client, projectId);
  if (!project) return null;

  const milestoneRes = await client.query(
    'SELECT status FROM milestones WHERE project_id = $1 AND archived_at IS NULL ORDER BY order_index',
    [projectId]
  );
  const milestones = milestoneRes.rows;
  const invoiceRes = await client.query(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'lunas' AND invoice_type <> 'pemeliharaan'), 0)::bigint AS paid_amount
     FROM invoices WHERE project_id = $1`,
    [projectId]
  );
  const paidAmount = Number(invoiceRes.rows[0].paid_amount || 0);
  const progress = calculateMilestoneProgress(milestones);
  const canComplete = canCompleteProject({ milestones, totalValue: project.total_value, paidAmount });
  let completedNow = false;

  let status = project.status;
  if (status !== 'dibatalkan') {
    if (canComplete) {
      status = 'selesai';
    } else if (milestones.some((milestone) => milestone.status === 'revisi_diminta')) {
      status = 'revisi';
    } else if (milestones.some((milestone) => milestone.status === 'menunggu_persetujuan')) {
      status = 'menunggu_review';
    } else if (milestones.length > 0 && milestones.every((milestone) => milestone.status === 'disetujui')) {
      status = 'serah_terima';
    } else if (paidAmount > 0 || project.start_date) {
      status = 'berjalan';
    } else {
      status = 'menunggu_dp';
    }
  }
  completedNow = project.status !== 'selesai' && status === 'selesai';

  const updatedRes = await client.query(
    `UPDATE projects
     SET progress_percent = $1,
         status = $2::varchar,
         completed_at = CASE WHEN $2::varchar = 'selesai' THEN COALESCE(completed_at, NOW()) ELSE NULL END,
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [progress, status, projectId]
  );
  const updatedProject = updatedRes.rows[0];

  if (completedNow) {
    await client.query(
      `INSERT INTO audit_logs (action, entity_type, entity_id, details)
       VALUES ('project.completed','project',$1,$2::jsonb)`,
      [projectId, JSON.stringify({ paidAmount, totalValue: Number(project.total_value), activeMilestoneCount: milestones.length })]
    );
  }

  if (project.related_lead_id && project.status !== 'dibatalkan') {
    await client.query(
      `UPDATE leads SET status = $1, updated_at = NOW()
       WHERE id = $2 AND status IN ('menang', 'selesai') AND status <> $1`,
      [status === 'selesai' ? 'selesai' : 'menang', project.related_lead_id]
    );
  }

  return {
    project: updatedProject,
    progress,
    paidAmount,
    canComplete,
    completedNow,
    activeMilestoneCount: milestones.length,
  };
}

