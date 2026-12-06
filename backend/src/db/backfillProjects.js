import { pool, withTransaction } from '../config/db.js';
import {
  createProjectMilestones,
  ensureProjectForApprovedProposal,
  recalculateProjectState,
} from '../modules/projects/workflow.js';

function optionValue(name) {
  const prefix = `${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) || '';
}

async function loadLeadMapping(db, leadId) {
  const leadRes = await db.query(
    `SELECT id, lead_code, project_title, company_name, service_category, status,
            estimated_min_price, estimated_max_price, user_id
     FROM leads WHERE id = $1`,
    [leadId]
  );
  const lead = leadRes.rows[0];
  if (!lead) return null;

  const proposalRes = await db.query(
    `SELECT id, proposal_number, title, total_price, service_category, scope_summary,
            milestones_plan, duration_days, dp_percentage, termin_percentage,
            pelunasan_percentage, client_id, status, approved_at, approved_ip, lead_id
     FROM proposals
     WHERE lead_id = $1
     ORDER BY approved_at DESC NULLS LAST, created_at DESC`,
    [lead.id]
  );
  const projectRes = await db.query(
    `SELECT p.id, p.project_code, p.proposal_id,
            (to_jsonb(p)->>'lead_id')::uuid AS lead_id,
            p.title, p.total_value, p.status, p.progress_percent, p.client_id,
            (SELECT COUNT(*)::int FROM milestones m
             WHERE m.project_id = p.id AND (to_jsonb(m)->>'archived_at') IS NULL) AS active_milestone_count,
            COALESCE((
              SELECT ROUND(AVG(CASE m.status
                WHEN 'belum_mulai' THEN 0
                WHEN 'dikerjakan' THEN 50
                WHEN 'menunggu_persetujuan' THEN 75
                WHEN 'revisi_diminta' THEN 50
                WHEN 'disetujui' THEN 100
                ELSE 0
              END))::int
              FROM milestones m
              WHERE m.project_id = p.id AND (to_jsonb(m)->>'archived_at') IS NULL
            ), 0) AS calculated_progress_percent,
            (SELECT COALESCE(SUM(i.amount), 0)::bigint FROM invoices i
             WHERE i.project_id = p.id AND i.status = 'lunas' AND i.invoice_type <> 'pemeliharaan') AS paid_core_amount,
            COALESCE((to_jsonb(p)->>'lead_id')::uuid, linked_proposal.lead_id) AS related_lead_id
     FROM projects p
     LEFT JOIN proposals linked_proposal ON linked_proposal.id = p.proposal_id
     WHERE (to_jsonb(p)->>'lead_id')::uuid = $1 OR linked_proposal.lead_id = $1
     ORDER BY p.created_at`,
    [lead.id]
  );

  return {
    lead,
    proposals: proposalRes.rows,
    approvedProposals: proposalRes.rows.filter((proposal) => proposal.status === 'disetujui'),
    projects: projectRes.rows,
  };
}

async function preview() {
  const leadsRes = await pool.query(
    `SELECT id FROM leads
     WHERE status IN ('menang','selesai')
     ORDER BY created_at, lead_code`
  );
  const mappings = [];
  for (const row of leadsRes.rows) {
    const mapping = await loadLeadMapping(pool, row.id);
    if (!mapping) continue;
    const proposal = mapping.approvedProposals.length === 1 ? mapping.approvedProposals[0] : null;
    const project = mapping.projects.length === 1 ? mapping.projects[0] : null;
    let recommendation = 'PERLU TINJAUAN MANUAL';
    if (mapping.approvedProposals.length === 1 && mapping.projects.length === 0) recommendation = 'BUAT PROYEK DARI PENAWARAN DISETUJUI';
    if (
      mapping.approvedProposals.length === 1 &&
      mapping.projects.length === 1 &&
      (project.proposal_id === proposal.id ||
        (!project.proposal_id && project.related_lead_id === mapping.lead.id))
    ) recommendation = 'HUBUNGKAN PROYEK LAMA KE PESANAN';

    mappings.push({
      lead: mapping.lead,
      approved_proposals: mapping.approvedProposals.map((item) => ({
        id: item.id,
        proposal_number: item.proposal_number,
        title: item.title,
        total_price: item.total_price,
      })),
      proposals: mapping.proposals.map((item) => ({
        id: item.id,
        proposal_number: item.proposal_number,
        title: item.title,
        status: item.status,
        total_price: item.total_price,
      })),
      projects: mapping.projects.map((item) => ({
        id: item.id,
        project_code: item.project_code,
        proposal_id: item.proposal_id,
        direct_lead_id: item.lead_id,
        related_lead_id: item.related_lead_id,
        title: item.title,
        total_value: item.total_value,
        status: item.status,
        progress_percent: item.progress_percent,
        calculated_progress_percent: item.calculated_progress_percent,
        active_milestone_count: item.active_milestone_count,
        paid_core_amount: item.paid_core_amount,
      })),
      recommendation,
      value_matches:
        proposal && project
          ? Number(proposal.total_price) === Number(project.total_value)
          : null,
    });
  }
  console.log(JSON.stringify({ mode: 'preview-only', mappings }, null, 2));
}

async function applyApprovedMappings(leadIds) {
  const results = [];
  for (const leadId of leadIds) {
    const result = await withTransaction(async (client) => {
      const leadRes = await client.query('SELECT * FROM leads WHERE id = $1 FOR UPDATE', [leadId]);
      const lead = leadRes.rows[0];
      if (!lead || !['menang', 'selesai'].includes(lead.status)) {
        const err = new Error(`Pesanan ${leadId} tidak ditemukan atau statusnya bukan Deal/Selesai.`);
        err.statusCode = 409;
        throw err;
      }

      const proposalRes = await client.query(
        `SELECT * FROM proposals
         WHERE lead_id = $1 AND status = 'disetujui'
         ORDER BY approved_at DESC NULLS LAST, created_at DESC
         FOR UPDATE`,
        [lead.id]
      );
      if (proposalRes.rows.length !== 1) {
        const err = new Error(`Pesanan ${lead.lead_code} harus memiliki tepat satu penawaran disetujui untuk backfill otomatis.`);
        err.statusCode = 409;
        throw err;
      }
      const proposal = proposalRes.rows[0];
      const projectsRes = await client.query(
        `SELECT p.*, COALESCE(p.lead_id, linked_proposal.lead_id) AS related_lead_id
         FROM projects p
         LEFT JOIN proposals linked_proposal ON linked_proposal.id = p.proposal_id
         WHERE p.lead_id = $1 OR linked_proposal.lead_id = $1
         ORDER BY p.created_at
         FOR UPDATE OF p`,
        [lead.id]
      );
      if (projectsRes.rows.length > 1) {
        const err = new Error(`Pesanan ${lead.lead_code} memiliki lebih dari satu proyek terkait. Tidak ada perubahan diterapkan untuk pesanan ini.`);
        err.statusCode = 409;
        throw err;
      }

      let project;
      let existingProjectValueMatches = true;
      if (projectsRes.rows[0]) {
        project = projectsRes.rows[0];
        existingProjectValueMatches = Number(project.total_value) === Number(proposal.total_price);
        if (project.proposal_id && project.proposal_id !== proposal.id) {
          const err = new Error(`Proyek ${project.project_code} terhubung ke penawaran lain. Pemetaan perlu ditinjau manual.`);
          err.statusCode = 409;
          throw err;
        }
        const clientId = proposal.client_id || lead.user_id;
        if (clientId && project.client_id !== clientId) {
          const err = new Error(`Akun klien proyek ${project.project_code} berbeda dari pesanan/penawaran.`);
          err.statusCode = 409;
          throw err;
        }
        const updatedRes = await client.query(
          `UPDATE projects
           SET lead_id = $1,
               proposal_id = COALESCE(proposal_id, $2),
               client_company = COALESCE(client_company, $3),
               updated_at = NOW()
           WHERE id = $4
           RETURNING *`,
          [lead.id, proposal.id, lead.company_name || proposal.client_company || '', project.id]
        );
        project = updatedRes.rows[0];
        const milestonesRes = await client.query(
          'SELECT COUNT(*)::int AS count FROM milestones WHERE project_id = $1 AND archived_at IS NULL',
          [project.id]
        );
        if (milestonesRes.rows[0].count === 0) {
          await createProjectMilestones(
            client,
            project.id,
            project.category || proposal.service_category || lead.service_category,
            proposal.milestones_plan,
            proposal.duration_days
          );
        }
      } else {
        project = await ensureProjectForApprovedProposal(client, proposal, lead);
      }

      const contractRes = await client.query(
        'SELECT id, project_id FROM contracts WHERE proposal_id = $1 FOR UPDATE',
        [proposal.id]
      );
      for (const contract of contractRes.rows) {
        if (contract.project_id && contract.project_id !== project.id) {
          const err = new Error(`Kontrak penawaran ${proposal.proposal_number} terhubung ke proyek lain.`);
          err.statusCode = 409;
          throw err;
        }
        await client.query('UPDATE contracts SET project_id = $1 WHERE id = $2 AND project_id IS NULL', [
          project.id,
          contract.id,
        ]);
      }

      const state = existingProjectValueMatches
        ? await recalculateProjectState(client, project.id)
        : null;
      const currentLeadStatusRes = await client.query('SELECT status FROM leads WHERE id = $1', [lead.id]);
      await client.query(
        `INSERT INTO audit_logs (action, entity_type, entity_id, details)
         VALUES ('project.reconciled','project',$1,$2::jsonb)`,
        [
          project.id,
          JSON.stringify({
            leadId: lead.id,
            proposalId: proposal.id,
            source: 'approved-project-backfill',
            valueMatches: Number(project.total_value) === Number(proposal.total_price),
          }),
        ]
      );
      return {
        lead_code: lead.lead_code,
        project_code: project.project_code,
        proposal_number: proposal.proposal_number,
        project_value: project.total_value,
        proposal_value: proposal.total_price,
        value_matches: Number(project.total_value) === Number(proposal.total_price),
        state_reconciled: Boolean(state),
        project_status: state?.project.status || project.status,
        progress_percent: state?.progress ?? project.progress_percent,
        paid_core_amount: state?.paidAmount ?? null,
        lead_status: currentLeadStatusRes.rows[0]?.status || lead.status,
      };
    });
    results.push(result);
  }
  console.log(JSON.stringify({ mode: 'apply', results }, null, 2));
}

async function main() {
  const apply = process.argv.includes('--apply');
  if (!apply) {
    await preview();
    return;
  }

  const leadIds = optionValue('--approved-lead-ids')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  if (leadIds.length === 0 || leadIds.some((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
    throw new Error('Gunakan --apply --approved-lead-ids=<UUID,...> hanya setelah hasil preview disetujui.');
  }
  await applyApprovedMappings(leadIds);
}

main()
  .catch((err) => {
    console.error(err.stack || err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
