import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Upload, Send, Download, FileText, CreditCard } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR, INVOICE_TYPE_LABELS } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

const PROJECT_STATUSES = [
  { value: 'menunggu_dp', label: 'Menunggu DP' },
  { value: 'berjalan', label: 'Sedang Dikerjakan' },
  { value: 'menunggu_review', label: 'Menunggu Review Klien' },
  { value: 'revisi', label: 'Dalam Revisi' },
  { value: 'serah_terima', label: 'Serah Terima' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'dibatalkan', label: 'Dibatalkan' },
];

/**
 * Halaman Detail & Pengelolaan Proyek (/admin/proyek/:id)
 */
export function AdminProjectDetail() {
  const { id } = useParams();
  const toast = useToast();

  const [detail, setDetail] = useState(null);
  const [staff, setStaff] = useState([]);
  const [newMs, setNewMs] = useState({ title: '', description: '', due_date: '' });
  const [noteByMs, setNoteByMs] = useState({});
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api
      .get(`/api/projects/${id}`)
      .then(setDetail)
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    load();
    api.get('/api/auth/staff-list').then((d) => setStaff(d.staff || [])).catch(() => {});
  }, [load]);

  const updateProject = async (patch) => {
    try {
      await api.patch(`/api/projects/${id}`, patch);
      toast.success('Informasi proyek diperbarui.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const addMilestone = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/api/projects/${id}/milestones`, newMs);
      setNewMs({ title: '', description: '', due_date: '' });
      toast.success('Tahap pengerjaan baru ditambahkan.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const updateMilestone = async (msId, status, deliverablesNote) => {
    try {
      await api.patch(`/api/projects/${id}/milestones/${msId}`, {
        status,
        ...(deliverablesNote !== undefined ? { deliverables_note: deliverablesNote } : {}),
      });
      toast.success(
        status === 'menunggu_persetujuan'
          ? 'Hasil tahap dikirim ke klien untuk review!'
          : 'Status tahap diperbarui.'
      );
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const uploadDeliverable = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'deliverable');
      await api.upload(`/api/projects/${id}/files`, fd);
      toast.success(`File "${file.name}" berhasil diunggah ke proyek.`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (error) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-rose-700">{error}</p>
        <Link to="/admin/proyek" className="btn-secondary mt-4 text-xs">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Proyek
        </Link>
      </div>
    );
  }

  if (!detail) {
    return <div className="py-12 text-center text-sm text-slate-500">Memuat detail proyek...</div>;
  }

  const { project, milestones, files, contracts, invoices } = detail;

  return (
    <div className="max-w-5xl space-y-6">
      <DocumentHead title={`${project.title} | Dasbor Admin`} />

      <Link to="/admin/proyek" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Proyek
      </Link>

      {/* Header & Team Controls */}
      <div className="card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-bold text-brand-700">{project.project_code}</p>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{project.title}</h1>
            <p className="mt-1 text-xs text-slate-500">
              Klien: <strong className="text-slate-900">{project.client_name}</strong> ({project.client_company || project.client_email}) • Nilai:{' '}
              <strong className="tabular-nums text-slate-900">{formatIDR(project.total_value)}</strong>
            </p>
          </div>
          <StatusBadge status={project.status} />
        </div>

        <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <div>
            <label className="label-field text-xs">Status Proyek</label>
            <select
              className="input-field py-2 text-xs font-semibold"
              value={project.status}
              onChange={(e) => updateProject({ status: e.target.value })}
            >
              {PROJECT_STATUSES.map((st) => (
                <option key={st.value} value={st.value}>{st.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field text-xs">Project Manager</label>
            <select
              className="input-field py-2 text-xs"
              value={project.pm_id || ''}
              onChange={(e) => updateProject({ pm_id: e.target.value || null })}
            >
              <option value="">— Belum Ditugaskan —</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field text-xs">Developer Penanggung Jawab</label>
            <select
              className="input-field py-2 text-xs"
              value={project.lead_dev_id || ''}
              onChange={(e) => updateProject({ lead_dev_id: e.target.value || null })}
            >
              <option value="">— Belum Ditugaskan —</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tahapan Pengerjaan */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Tahapan Pengerjaan ({milestones.length})</h2>
            <p className="text-xs text-slate-500">Tulis link preview atau catatan progres, lalu kirim ke klien untuk disetujui.</p>
          </div>
          <span className="tabular-nums rounded-full bg-brand-50 px-3 py-1 text-xs font-extrabold text-brand-700">
            Progres: {project.progress_percent}%
          </span>
        </div>

        <div className="space-y-3">
          {milestones.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-slate-400">TAHAP {m.order_index}</span>
                  <h3 className="text-sm font-extrabold text-slate-900">{m.title}</h3>
                  <p className="text-slate-600">{m.description} • Estimasi: {formatDateID(m.due_date)}</p>
                </div>
                <StatusBadge status={m.status} />
              </div>

              {m.client_feedback && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
                  <strong>Catatan Revisi dari Klien:</strong> {m.client_feedback}
                </div>
              )}

              <div>
                <input
                  className="input-field py-2 text-xs"
                  placeholder="Tulis link preview / catatan hasil untuk dilihat klien..."
                  value={noteByMs[m.id] !== undefined ? noteByMs[m.id] : m.deliverables_note || ''}
                  onChange={(e) => setNoteByMs({ ...noteByMs, [m.id]: e.target.value })}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => updateMilestone(m.id, 'dikerjakan', noteByMs[m.id] ?? m.deliverables_note)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Tandai Sedang Dikerjakan
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateMilestone(
                      m.id,
                      'menunggu_persetujuan',
                      noteByMs[m.id] ?? m.deliverables_note ?? 'Hasil tahap ini telah selesai dan siap Anda periksa.'
                    )
                  }
                  className="btn-primary px-3.5 py-1.5 text-xs"
                >
                  <Send className="h-3.5 w-3.5" /> Kirim ke Klien untuk Review
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={addMilestone} className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 space-y-2.5">
          <p className="text-xs font-extrabold text-slate-700">Tambah Tahap Pengerjaan Baru</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <input required placeholder="Nama tahap (misal: Revisi Akhir & Go-Live)" className="input-field py-2 text-xs" value={newMs.title} onChange={(e) => setNewMs({ ...newMs, title: e.target.value })} />
            <input type="date" className="input-field py-2 text-xs" value={newMs.due_date} onChange={(e) => setNewMs({ ...newMs, due_date: e.target.value })} />
          </div>
          <input placeholder="Deskripsi singkat pekerjaan" className="input-field py-2 text-xs" value={newMs.description} onChange={(e) => setNewMs({ ...newMs, description: e.target.value })} />
          <button type="submit" className="btn-secondary py-1.5 px-3 text-xs">
            <Plus className="h-3.5 w-3.5" /> Tambah Tahap
          </button>
        </form>
      </div>

      {/* Files, Contracts & Invoices Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">Kontrak &amp; File Proyek</h3>
            <label className="btn-primary cursor-pointer px-3 py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5" /> Unggah File
              <input type="file" className="hidden" onChange={uploadDeliverable} />
            </label>
          </div>

          {contracts.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-2 font-bold text-emerald-950">
                <FileText className="h-4 w-4 text-emerald-700" /> Kontrak {c.contract_number}
              </span>
              <a href={`/api/projects/${project.id}/contracts/${c.id}/download`} className="btn-secondary px-2.5 py-1 text-xs">
                <Download className="h-3.5 w-3.5" /> PDF
              </a>
            </div>
          ))}

          {files.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada file terunggah.</p>
          ) : (
            <div className="space-y-2">
              {files.map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{f.file_name}</p>
                    <p className="text-[11px] text-slate-500">{formatDateID(f.created_at)}</p>
                  </div>
                  <a href={`/api/projects/${project.id}/files/${f.id}/download`} className="btn-secondary px-2.5 py-1 text-xs shrink-0">
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">Tagihan Proyek</h3>
            <Link to="/admin/tagihan" className="text-xs font-bold text-brand-700 hover:underline inline-flex items-center gap-1">
              <CreditCard className="h-3.5 w-3.5" /> Kelola / Terbitkan Tagihan →
            </Link>
          </div>
          {invoices.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada tagihan untuk proyek ini.</p>
          ) : (
            <div className="space-y-2.5">
              {invoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-xs">
                  <div>
                    <p className="font-mono font-bold text-slate-900">{inv.invoice_number}</p>
                    <p className="text-slate-500">{INVOICE_TYPE_LABELS[inv.invoice_type]} • {formatIDR(inv.amount)}</p>
                  </div>
                  <StatusBadge status={inv.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
