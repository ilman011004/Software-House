import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMilestonePlan,
  calculateMilestoneProgress,
  canCompleteProject,
  ensureProjectForApprovedOrder,
  isMilestoneStatusOverrideRequired,
  startApprovedProject,
} from '../src/modules/projects/workflow.js';

test('progres proyek dihitung rata dari status seluruh tahap aktif', () => {
  const progress = calculateMilestoneProgress([
    { status: 'dikerjakan' },
    { status: 'menunggu_persetujuan' },
    { status: 'belum_mulai' },
  ]);
  assert.equal(progress, 42);
  assert.equal(calculateMilestoneProgress([]), 0);
});

test('proyek hanya dapat selesai jika semua tahap disetujui dan nilai inti sudah lunas', () => {
  const milestones = [{ status: 'disetujui' }, { status: 'disetujui' }];
  assert.equal(canCompleteProject({ milestones, totalValue: 15000000, paidAmount: 14999999 }), false);
  assert.equal(canCompleteProject({ milestones, totalValue: 15000000, paidAmount: 15000000 }), true);
  assert.equal(
    canCompleteProject({
      milestones: [{ status: 'disetujui' }, { status: 'menunggu_persetujuan' }],
      totalValue: 15000000,
      paidAmount: 15000000,
    }),
    false
  );
});

test('rencana tahap default tersedia untuk kategori proyek yang dikenali', () => {
  for (const category of ['website', 'mobile', 'custom_system']) {
    const plan = buildMilestonePlan(category, [], 30);
    assert.equal(plan.length, 3);
    assert.ok(plan.every((milestone) => milestone.title && milestone.description));
  }
});

test('perubahan status keputusan klien memerlukan override admin', () => {
  assert.equal(isMilestoneStatusOverrideRequired('belum_mulai', 'dikerjakan'), false);
  assert.equal(isMilestoneStatusOverrideRequired('dikerjakan', 'belum_mulai'), false);
  assert.equal(isMilestoneStatusOverrideRequired('dikerjakan', 'menunggu_persetujuan'), false);
  assert.equal(isMilestoneStatusOverrideRequired('dikerjakan', 'revisi_diminta'), true);
  assert.equal(isMilestoneStatusOverrideRequired('menunggu_persetujuan', 'dikerjakan'), true);
  assert.equal(isMilestoneStatusOverrideRequired('disetujui', 'belum_mulai'), true);
});

test('pesanan tanpa penawaran dapat membuat proyek bernilai final dan memulai tahap pertama', async () => {
  const state = { project: null, milestones: [], history: [] };
  const client = {
    async query(sql, params = []) {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      if (normalized.includes('WHERE p.lead_id = $1 OR linked_proposal.lead_id = $1')) {
        return { rows: state.project ? [state.project] : [] };
      }
      if (normalized.startsWith('INSERT INTO projects')) {
        state.project = {
          id: 'project-1',
          lead_id: params[2],
          client_id: params[3],
          title: params[5],
          category: params[6],
          total_value: params[8],
          status: 'berjalan',
          start_date: new Date(),
        };
        return { rows: [state.project] };
      }
      if (normalized.startsWith('INSERT INTO milestones')) {
        const milestone = {
          id: `milestone-${state.milestones.length + 1}`,
          order_index: params[1],
          title: params[2],
          status: 'belum_mulai',
        };
        state.milestones.push(milestone);
        return { rows: [milestone] };
      }
      if (normalized.startsWith('SELECT COALESCE(p.lead_id, pr.lead_id)')) {
        return { rows: [{ related_lead_id: 'lead-1' }] };
      }
      if (normalized.startsWith('SELECT id FROM leads')) return { rows: [{ id: 'lead-1' }] };
      if (normalized.includes('FOR UPDATE OF p')) {
        return { rows: [{ ...state.project, related_lead_id: 'lead-1' }] };
      }
      if (normalized.startsWith('SELECT id, status FROM milestones')) {
        return { rows: state.milestones.slice(0, 1) };
      }
      if (normalized.startsWith("UPDATE milestones SET status = 'dikerjakan'")) {
        state.milestones[0].status = 'dikerjakan';
        return { rows: [state.milestones[0]] };
      }
      if (normalized.startsWith('INSERT INTO milestone_status_history')) {
        state.history.push(params);
        return { rows: [] };
      }
      if (normalized.startsWith('UPDATE projects SET start_date')) {
        state.project.status = 'berjalan';
        state.project.start_date = new Date();
        return { rows: [state.project] };
      }
      if (normalized.startsWith('SELECT status FROM milestones')) {
        return { rows: state.milestones.map(({ status }) => ({ status })) };
      }
      if (normalized.includes('SUM(amount) FILTER')) return { rows: [{ paid_amount: 0 }] };
      if (normalized.startsWith('UPDATE projects SET progress_percent')) {
        state.project.progress_percent = params[0];
        state.project.status = params[1];
        return { rows: [state.project] };
      }
      if (normalized.startsWith('UPDATE leads SET status')) return { rows: [] };
      throw new Error(`Unexpected query in test: ${normalized}`);
    },
  };
  const lead = {
    id: 'lead-1',
    user_id: 'client-1',
    project_title: 'Website Usaha',
    service_category: 'website',
    requirements: 'Website untuk usaha lokal.',
  };

  const project = await ensureProjectForApprovedOrder(client, lead, { totalValue: 15000000 });
  const started = await startApprovedProject(client, project.id);

  assert.equal(project.total_value, 15000000);
  assert.equal(state.milestones.length, 3);
  assert.equal(state.milestones[0].status, 'dikerjakan');
  assert.equal(state.history.length, 1);
  assert.equal(started.status, 'berjalan');
  assert.equal(started.progress_percent, 17);
});

test('nilai final wajib tersedia untuk proyek pesanan tanpa penawaran', async () => {
  await assert.rejects(
    ensureProjectForApprovedOrder(
      { query: async () => { throw new Error('Database tidak seharusnya dipanggil'); } },
      { id: 'lead-1', user_id: 'client-1' },
      { totalValue: 0 }
    ),
    /Nilai final yang disepakati wajib diisi/
  );
});
