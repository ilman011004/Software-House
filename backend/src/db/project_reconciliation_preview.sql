-- Read-only preview. Run this and review the result before any reconciliation.
-- No data is updated or inserted by this file.

SELECT
  l.id AS lead_id,
  l.lead_code,
  l.project_title AS order_title,
  l.company_name,
  l.status AS order_status,
  l.estimated_min_price,
  l.estimated_max_price,
  pr.id AS approved_proposal_id,
  pr.proposal_number,
  pr.title AS proposal_title,
  pr.total_price AS proposal_value,
  p.id AS project_id,
  p.project_code,
  p.title AS project_title,
  p.total_value AS project_value,
  p.status AS project_status,
  p.progress_percent AS stored_progress_percent,
  milestones.active_milestone_count,
  milestones.calculated_progress_percent,
  payments.paid_core_amount,
  CASE
    WHEN pr.id IS NULL THEN 'TIDAK ADA PENAWARAN DISETUJUI - PERLU PEMERIKSAAN'
    WHEN p.id IS NULL THEN 'BELUM ADA PROYEK'
    WHEN p.status = 'selesai' AND (
      milestones.active_milestone_count = 0 OR
      NOT milestones.all_milestones_approved OR
      payments.paid_core_amount < p.total_value
    ) THEN 'STATUS SELESAI TIDAK SESUAI TAHAPAN/TAGIHAN'
    WHEN p.progress_percent <> milestones.calculated_progress_percent THEN 'PROGRES TERSIMPAN BERBEDA DARI HITUNGAN TAHAP'
    WHEN p.total_value = pr.total_price THEN 'NILAI SESUAI PENAWARAN'
    ELSE 'PERIKSA SELISIH NILAI - JANGAN TIMPA'
  END AS review_note
FROM leads l
LEFT JOIN LATERAL (
  SELECT proposal.*
  FROM proposals proposal
  WHERE proposal.lead_id = l.id AND proposal.status = 'disetujui'
  ORDER BY proposal.approved_at DESC NULLS LAST, proposal.created_at DESC
  LIMIT 1
) pr ON TRUE
LEFT JOIN LATERAL (
  SELECT project.*,
         (to_jsonb(project)->>'lead_id')::uuid AS direct_lead_id
  FROM projects project
  LEFT JOIN proposals linked_proposal ON linked_proposal.id = project.proposal_id
  WHERE (to_jsonb(project)->>'lead_id')::uuid = l.id OR linked_proposal.lead_id = l.id
  ORDER BY CASE WHEN (to_jsonb(project)->>'lead_id')::uuid = l.id THEN 0 ELSE 1 END, project.created_at DESC
  LIMIT 1
) p ON TRUE
LEFT JOIN LATERAL (
  SELECT
    COUNT(*)::int AS active_milestone_count,
    COALESCE(ROUND(AVG(CASE m.status
      WHEN 'belum_mulai' THEN 0
      WHEN 'dikerjakan' THEN 50
      WHEN 'menunggu_persetujuan' THEN 75
      WHEN 'revisi_diminta' THEN 50
      WHEN 'disetujui' THEN 100
      ELSE 0
    END)), 0)::int AS calculated_progress_percent,
    COALESCE(BOOL_AND(m.status = 'disetujui'), FALSE) AS all_milestones_approved
  FROM milestones m
  WHERE m.project_id = p.id
    AND (to_jsonb(m)->>'archived_at') IS NULL
) milestones ON p.id IS NOT NULL
LEFT JOIN LATERAL (
  SELECT COALESCE(SUM(i.amount), 0)::bigint AS paid_core_amount
  FROM invoices i
  WHERE i.project_id = p.id AND i.status = 'lunas' AND i.invoice_type <> 'pemeliharaan'
) payments ON p.id IS NOT NULL
WHERE l.status IN ('menang', 'selesai')
ORDER BY l.created_at, l.lead_code;

-- Show all existing projects related to qualifying orders, including duplicate candidates.
SELECT
  l.id AS lead_id,
  l.lead_code,
  l.project_title AS order_title,
  p.id AS project_id,
  p.project_code,
  p.title AS project_title,
  p.total_value AS project_value,
  p.status AS project_status,
  p.progress_percent AS stored_progress_percent,
  pr.id AS proposal_id,
  pr.proposal_number,
  pr.total_price AS proposal_value,
  (to_jsonb(p)->>'lead_id')::uuid AS direct_lead_id
FROM leads l
JOIN proposals pr ON pr.lead_id = l.id
JOIN projects p ON p.proposal_id = pr.id OR (to_jsonb(p)->>'lead_id')::uuid = l.id
WHERE l.status IN ('menang', 'selesai')
ORDER BY l.lead_code, p.created_at, p.project_code;
