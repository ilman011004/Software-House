import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  Pencil,
  Phone,
  Play,
  Plus,
  Save,
  Settings2,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR, INVOICE_TYPE_LABELS } from '../../lib/format';
import {
  buildInvoiceWhatsAppMessage,
  buildReceiptWhatsAppMessage,
  buildWhatsAppUrl,
  getInvoicePaymentUrl,
} from '../../lib/invoiceActions';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ManualPaymentModal } from '../../components/billing/ManualPaymentModal';
import { DocumentHead } from '../../components/seo/DocumentHead';

const MILESTONE_STATUS_LABELS = {
  belum_mulai: 'Belum Mulai',
  dikerjakan: 'Dikerjakan',
  menunggu_persetujuan: 'Menunggu Persetujuan Klien',
  revisi_diminta: 'Revisi Diminta',
  disetujui: 'Disetujui Klien',
};

/**
 * Halaman Detail & Pengelolaan Proyek (/admin/proyek/:id)
 */
export function AdminProjectDetail() {
  const { id } = useParams();
  const { settings } = useSite();
  const toast = useToast();

  const [detail, setDetail] = useState(null);
  const [staff, setStaff] = useState([]);
  const [newMs, setNewMs] = useState({ title: '', description: '', due_date: '', deliverables_note: '' });
  const [noteByMs, setNoteByMs] = useState({});
  const [editingMs, setEditingMs] = useState(null);
  const [updatingStatusMs, setUpdatingStatusMs] = useState(null);
  const [confirmingInvoice, setConfirmingInvoice] = useState(null);
  const [copiedInvId, setCopiedInvId] = useState(null);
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
      setNewMs({ title: '', description: '', due_date: '', deliverables_note: '' });
      toast.success('Tahap pengerjaan baru ditambahkan.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const updateMilestone = async (msId, changes) => {
    try {
      await api.patch(`/api/projects/${id}/milestones/${msId}`, changes);
      toast.success(
        changes.status === 'menunggu_persetujuan'
          ? 'Hasil tahap dikirim ke klien untuk review!'
          : changes.status
            ? 'Status tahap diperbarui.'
            : 'Informasi tahap diperbarui.'
      );
      load();
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    }
  };

  const changeMilestoneStatus = async (milestone, nextStatus) => {
    if (nextStatus === milestone.status) return;

    const needsOverride =
      ['disetujui', 'revisi_diminta'].includes(nextStatus) ||
      ['disetujui', 'menunggu_persetujuan'].includes(milestone.status);
    const changes = { status: nextStatus };

    if (needsOverride) {
      if (!window.confirm(`Ubah status tahap "${milestone.title}" secara manual? Perubahan keputusan klien akan dicatat sebagai override admin.`)) return;
      const reason = window.prompt('Alasan perubahan status (minimal 10 karakter):');
      if (reason === null) return;
      if (reason.trim().length < 10) {
        toast.error('Alasan perubahan status harus minimal 10 karakter.');
        return;
      }
      changes.override_client_decision = true;
      changes.reason = reason.trim();
    }

    if (nextStatus === 'menunggu_persetujuan') {
      changes.deliverables_note =
        noteByMs[milestone.id]?.trim() ||
        milestone.deliverables_note ||
        'Hasil tahap ini telah selesai dan siap Anda periksa.';
    }

    setUpdatingStatusMs(milestone.id);
    try {
      await updateMilestone(milestone.id, changes);
    } finally {
      setUpdatingStatusMs(null);
    }
  };

  const completeMilestoneDirectly = async (milestone) => {
    if (!window.confirm(`Tandai tahap "${milestone.title}" sudah selesai & disetujui klien via WhatsApp?`)) return;
    setUpdatingStatusMs(milestone.id);
    try {
      await updateMilestone(milestone.id, {
        status: 'disetujui',
        override_client_decision: true,
        reason: 'Disetujui klien melalui koordinasi WhatsApp.',
        deliverables_note:
          noteByMs[milestone.id]?.trim() ||
          milestone.deliverables_note ||
          'Tahap diselesaikan dan disetujui klien via WhatsApp.',
      });
    } finally {
      setUpdatingStatusMs(null);
    }
  };

  const saveMilestone = async (e) => {
    e.preventDefault();
    if (!editingMs) return;
    const saved = await updateMilestone(editingMs.id, {
      title: editingMs.title,
      description: editingMs.description,
      due_date: editingMs.due_date || null,
      deliverables_note: editingMs.deliverables_note,
    });
    if (saved) setEditingMs(null);
  };

  const moveMilestone = (milestone, offset) =>
    updateMilestone(milestone.id, { order_index: milestone.order_index + offset });

  const archiveMilestone = async (milestone) => {
    if (!window.confirm(`Arsipkan tahap "${milestone.title}"? Tahap ini akan hilang dari progres aktif, tetapi riwayatnya tetap tersimpan.`)) return;
    const enteredReason = window.prompt('Alasan pengarsipan (wajib untuk tahap yang disetujui, terkait tagihan, atau memiliki file/tiket):');
    if (enteredReason === null) return;
    const reason = enteredReason.trim();
    if (reason && reason.length < 10) {
      toast.error('Alasan pengarsipan harus minimal 10 karakter.');
      return;
    }
    try {
      await api.delete(`/api/projects/${id}/milestones/${milestone.id}`, {
        confirm_archive: true,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      toast.success('Tahap berhasil diarsipkan.');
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

  const { project, milestones, archivedMilestones = [], files, contracts, invoices, paymentPlan } = detail;
  const canEditStages = !['selesai', 'dibatalkan'].includes(project.status);
  const approvedStagesCount = milestones.filter((m) => m.status === 'disetujui').length;
  const allStagesApproved = milestones.length > 0 && approvedStagesCount === milestones.length;
  const isPaidFull = Boolean(paymentPlan?.isFullyPaid);

  const clientWaHref = project.client_phone
    ? buildWhatsAppUrl(
        project.client_phone,
        `Halo ${project.client_name}, update terkait proyek "${project.title}" (${project.project_code}): `
      )
    : '';

  const copyInvoiceLink = (inv) => {
    const url = getInvoicePaymentUrl(inv.public_token);
    if (!url) return;
    navigator.clipboard?.writeText(url);
    setCopiedInvId(inv.id);
    toast.success('Link pembayaran disalin ke clipboard.');
    setTimeout(() => setCopiedInvId(null), 1800);
  };

  const getInvoiceWaHref = (inv) => {
    const paymentUrl = getInvoicePaymentUrl(inv.public_token);
    const text =
      inv.status === 'lunas'
        ? buildReceiptWhatsAppMessage({
            brandName: settings.brand_name,
            invoice: inv,
            clientName: project.client_name,
            paymentUrl,
          })
        : buildInvoiceWhatsAppMessage({
            brandName: settings.brand_name,
            invoice: inv,
            clientName: project.client_name,
            paymentUrl,
          });
    return buildWhatsAppUrl(project.client_phone, text);
  };

  return (
    <div className="max-w-5xl space-y-6">
      <DocumentHead title={`${project.title} | Dasbor Admin`} />

      <Link to="/admin/proyek" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Proyek
      </Link>

      {/* Header & Checklist Syarat Selesai */}
      <div className="card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-bold text-brand-700">{project.project_code}</p>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{project.title}</h1>
            <p className="mt-1 text-xs text-slate-500">
              Klien: <strong className="text-slate-900">{project.client_name}</strong> ({project.client_company || project.client_email}) • Nilai:{' '}
              <strong className="tabular-nums text-slate-900">{formatIDR(project.total_value)}</strong>
            </p>
            {project.lead_id && (
              <Link
                to={`/admin/leads/${project.lead_id}`}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline"
              >
                Lihat Pesanan{project.lead_code ? ` ${project.lead_code}` : ''} <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {clientWaHref && (
              <a
                href={clientWaHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Phone className="h-3.5 w-3.5" /> Chat WA Klien
              </a>
            )}
            <StatusBadge status={project.status} />
          </div>
        </div>

        {/* Checklist Syarat Proyek Selesai (Jelas & Tidak Bikin Bingung) */}
        <div className="grid gap-3 rounded-2xl border border-brand-200/80 bg-[#FAF7F2] p-4 sm:grid-cols-2 text-xs">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${allStagesApproved ? 'text-emerald-600' : 'text-slate-300'}`} />
            <div>
              <p className="font-extrabold text-[#1F1610]">
                1. Tahap Disetujui Klien ({approvedStagesCount}/{milestones.length})
              </p>
              <p className="text-slate-600">
                {allStagesApproved ? 'Seluruh tahap pengerjaan sudah di-ACC klien.' : 'Koordinasikan hasil tiap tahap via WhatsApp lalu klik Tandai Selesai (ACC WA).'}
              </p>
            </div>
          </div>
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${isPaidFull ? 'text-emerald-600' : 'text-slate-300'}`} />
              <div>
                <p className="font-extrabold text-[#1F1610]">
                  2. Pembayaran ({formatIDR(paymentPlan?.paidTotal || 0)} / {formatIDR(project.total_value)})
                </p>
                <p className="text-slate-600">
                  {isPaidFull
                    ? 'Seluruh tagihan kontrak sudah lunas 100%.'
                    : `Sisa ${formatIDR(paymentPlan?.remainingAmount || 0)} — proyek selesai otomatis saat lunas.`}
                </p>
              </div>
            </div>
            {!isPaidFull && canEditStages && (
              <Link
                to={`/admin/tagihan/baru?projectId=${project.id}`}
                className="btn-primary shrink-0 px-3 py-1.5 text-[11px]"
              >
                + Tagih
              </Link>
            )}
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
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

      {/* Tahapan Pengerjaan (1 Aksi Utama per Tahap, Aksi Lanjutan Dilipat Rapi) */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Tahapan Pengerjaan ({milestones.length})</h2>
            <p className="text-xs text-slate-500">Kerjakan tahap secara berurutan lalu klik <strong>Kirim Hasil ke Klien</strong> saat siap diperiksa.</p>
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
                  <p className="text-slate-600">{m.description || 'Belum ada deskripsi'} • Estimasi: {formatDateID(m.due_date)}</p>
                </div>
                <StatusBadge status={m.status} />
              </div>

              {editingMs?.id === m.id ? (
                <form onSubmit={saveMilestone} className="space-y-2 rounded-lg bg-slate-50 p-3">
                  <input
                    required
                    minLength={3}
                    maxLength={200}
                    className="input-field py-2 text-xs"
                    placeholder="Nama tahap"
                    value={editingMs.title}
                    onChange={(e) => setEditingMs({ ...editingMs, title: e.target.value })}
                  />
                  <textarea
                    maxLength={3000}
                    rows={2}
                    className="input-field py-2 text-xs"
                    placeholder="Deskripsi tahap"
                    value={editingMs.description}
                    onChange={(e) => setEditingMs({ ...editingMs, description: e.target.value })}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="date"
                      className="input-field py-2 text-xs"
                      value={editingMs.due_date}
                      onChange={(e) => setEditingMs({ ...editingMs, due_date: e.target.value })}
                    />
                    <input
                      maxLength={3000}
                      className="input-field py-2 text-xs"
                      placeholder="Link preview / catatan hasil untuk klien"
                      value={editingMs.deliverables_note}
                      onChange={(e) => setEditingMs({ ...editingMs, deliverables_note: e.target.value })}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="btn-primary px-3 py-1.5 text-xs"><Save className="h-3.5 w-3.5" /> Simpan Perubahan</button>
                    <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setEditingMs(null)}>Batal</button>
                  </div>
                </form>
              ) : (
                <>
                  {m.client_feedback && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
                      <strong>Catatan Revisi dari Klien:</strong> {m.client_feedback}
                    </div>
                  )}

                  {m.deliverables_note && (
                    <div className="break-all rounded-lg border border-slate-100 bg-slate-50 p-3 text-slate-700">
                      <span className="font-bold">Preview / catatan hasil:</span> {m.deliverables_note}
                    </div>
                  )}

                  {/* 1 Aksi Utama sesuai Status Tahap */}
                  {canEditStages && m.status === 'belum_mulai' && (
                    <div>
                      <button
                        type="button"
                        disabled={updatingStatusMs === m.id}
                        onClick={() => changeMilestoneStatus(m, 'dikerjakan')}
                        className="btn-primary px-4 py-2 text-xs"
                      >
                        <Play className="h-3.5 w-3.5" /> Mulai Kerjakan Tahap Ini
                      </button>
                    </div>
                  )}

                  {canEditStages && ['dikerjakan', 'revisi_diminta'].includes(m.status) && (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        className="input-field flex-1 py-2 text-xs"
                        placeholder="Catatan hasil / link preview (opsional)..."
                        value={noteByMs[m.id] !== undefined ? noteByMs[m.id] : m.deliverables_note || ''}
                        onChange={(e) => setNoteByMs({ ...noteByMs, [m.id]: e.target.value })}
                      />
                      <button
                        type="button"
                        disabled={updatingStatusMs === m.id}
                        onClick={() => completeMilestoneDirectly(m)}
                        className="btn-primary shrink-0 px-4 py-2 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Tandai Selesai (ACC WA)
                      </button>
                    </div>
                  )}

                  {m.status === 'menunggu_persetujuan' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <span>Menunggu konfirmasi klien (koordinasi via WhatsApp).</span>
                      {canEditStages && (
                        <button
                          type="button"
                          disabled={updatingStatusMs === m.id}
                          onClick={() => completeMilestoneDirectly(m)}
                          className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          ✓ Tandai ACC WA
                        </button>
                      )}
                    </div>
                  )}
                  {m.status === 'disetujui' && (
                    <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                      ✓ Tahap telah disetujui klien.
                    </p>
                  )}

                  {/* Aksi Lanjutan dilipat agar tidak memenuhi layar */}
                  {canEditStages && (
                    <details className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                      <summary className="cursor-pointer inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-slate-900">
                        <Settings2 className="h-3.5 w-3.5" /> Kelola Tahap (Edit, Urutan, Status Manual, Arsipkan)
                      </summary>
                      <div className="mt-3 space-y-2.5 border-t border-slate-200/70 pt-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingMs({
                              id: m.id,
                              title: m.title,
                              description: m.description || '',
                              due_date: m.due_date ? new Date(m.due_date).toISOString().slice(0, 10) : '',
                              deliverables_note: noteByMs[m.id] ?? m.deliverables_note ?? '',
                            })}
                            className="btn-secondary px-3 py-1.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit Tahap
                          </button>
                          <button type="button" disabled={m.order_index <= 1} onClick={() => moveMilestone(m, -1)} className="btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40" aria-label="Pindahkan tahap ke atas">
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" disabled={m.order_index >= milestones.length} onClick={() => moveMilestone(m, 1)} className="btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40" aria-label="Pindahkan tahap ke bawah">
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <select
                            aria-label={`Ubah status tahap ${m.order_index}: ${m.title}`}
                            className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                            value={m.status}
                            disabled={updatingStatusMs === m.id}
                            onChange={(e) => changeMilestoneStatus(m, e.target.value)}
                          >
                            {Object.entries(MILESTONE_STATUS_LABELS).map(([status, label]) => (
                              <option key={status} value={status}>{label}</option>
                            ))}
                          </select>
                          <button type="button" onClick={() => archiveMilestone(m)} className="btn-secondary px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50">
                            <Trash2 className="h-3.5 w-3.5" /> Arsipkan
                          </button>
                        </div>
                        {m.status_history?.[0] && (
                          <p className="text-[11px] text-slate-500">
                            Perubahan terakhir: {MILESTONE_STATUS_LABELS[m.status_history[0].from_status] || 'Tahap dibuat'} →{' '}
                            {MILESTONE_STATUS_LABELS[m.status_history[0].to_status] || m.status_history[0].to_status}
                            {m.status_history[0].changed_by_name ? ` oleh ${m.status_history[0].changed_by_name}` : ''} • {formatDateID(m.status_history[0].created_at)}
                            {m.status_history[0].is_override ? ' • Override admin' : ''}
                          </p>
                        )}
                      </div>
                    </details>
                  )}
                </>
              )}
            </div>
          ))}
        </div>

        {archivedMilestones.length > 0 && (
          <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <summary className="cursor-pointer text-xs font-bold text-slate-700">Riwayat tahap yang diarsipkan ({archivedMilestones.length})</summary>
            <div className="mt-3 space-y-2">
              {archivedMilestones.map((m) => (
                <div key={m.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                  <p className="font-bold text-slate-800">{m.title} <span className="font-normal text-slate-500">— {MILESTONE_STATUS_LABELS[m.status] || m.status}</span></p>
                  {m.archive_reason && <p className="mt-1 text-slate-500">Alasan: {m.archive_reason}</p>}
                </div>
              ))}
            </div>
          </details>
        )}

        {canEditStages && (
          <details className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <summary className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-700">
              <Plus className="h-3.5 w-3.5" /> Tambah Tahap Pengerjaan Baru
            </summary>
            <form onSubmit={addMilestone} className="mt-3 space-y-2.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <input required placeholder="Nama tahap (misal: Revisi Akhir & Go-Live)" className="input-field py-2 text-xs" value={newMs.title} onChange={(e) => setNewMs({ ...newMs, title: e.target.value })} />
                <input type="date" className="input-field py-2 text-xs" value={newMs.due_date} onChange={(e) => setNewMs({ ...newMs, due_date: e.target.value })} />
              </div>
              <input placeholder="Deskripsi singkat pekerjaan" className="input-field py-2 text-xs" value={newMs.description} onChange={(e) => setNewMs({ ...newMs, description: e.target.value })} />
              <input placeholder="Link preview / catatan hasil (opsional)" className="input-field py-2 text-xs" value={newMs.deliverables_note} onChange={(e) => setNewMs({ ...newMs, deliverables_note: e.target.value })} />
              <button type="submit" className="btn-primary py-1.5 px-4 text-xs">
                <Plus className="h-3.5 w-3.5" /> Simpan Tahap Baru
              </button>
            </form>
          </details>
        )}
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-slate-900">Tagihan Proyek</h3>
            <Link
              to={`/admin/tagihan/baru?projectId=${project.id}`}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <CreditCard className="h-3.5 w-3.5" /> + Terbitkan Tagihan
            </Link>
          </div>
          {invoices.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada tagihan untuk proyek ini.</p>
          ) : (
            <div className="space-y-2.5">
              {invoices.map((inv) => {
                const isUnpaid = ['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status);
                const isPaid = inv.status === 'lunas';
                return (
                  <div key={inv.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono font-bold text-slate-900">{inv.invoice_number}</p>
                        <p className="text-slate-500">
                          {INVOICE_TYPE_LABELS[inv.invoice_type]} • <strong className="tabular-nums text-slate-900">{formatIDR(inv.amount)}</strong>
                        </p>
                      </div>
                      <StatusBadge status={inv.status} />
                    </div>

                    <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                      {isUnpaid && (
                        <>
                          <a
                            href={getInvoiceWaHref(inv)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-3 w-3" /> Kirim WA
                          </a>
                          {inv.public_token && (
                            <>
                              <button
                                type="button"
                                onClick={() => copyInvoiceLink(inv)}
                                className="btn-secondary px-2.5 py-1 text-[11px]"
                              >
                                {copiedInvId === inv.id ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                                {copiedInvId === inv.id ? 'Tersalin' : 'Salin Link'}
                              </button>
                              <a
                                href={`/bayar/${inv.public_token}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary px-2 py-1 text-[11px]"
                                title="Tes halaman pembayaran klien"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmingInvoice(inv)}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Tandai Lunas
                          </button>
                        </>
                      )}

                      {isPaid && (
                        <>
                          <a
                            href={`/api/billing/invoices/${inv.id}/receipt`}
                            className="btn-secondary px-2.5 py-1 text-[11px]"
                          >
                            <Download className="h-3 w-3" /> Kwitansi PDF
                          </a>
                          <a
                            href={getInvoiceWaHref(inv)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-3 w-3" /> Kirim WA Lunas
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ManualPaymentModal
        invoice={confirmingInvoice}
        onClose={() => setConfirmingInvoice(null)}
        onConfirmed={(res) => {
          toast.success(res.message);
          load();
        }}
      />
    </div>
  );
}
