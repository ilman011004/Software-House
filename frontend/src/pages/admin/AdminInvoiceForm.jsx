import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save, Loader2, Sparkles } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { DocumentHead } from '../../components/seo/DocumentHead';

const DUE_PRESETS = [
  { days: 3, label: '3 Hari' },
  { days: 7, label: '7 Hari (Standar)' },
  { days: 14, label: '14 Hari' },
  { days: 30, label: '30 Hari' },
];

function buildDefaultDescription(type, projectTitle) {
  const title = projectTitle || 'Proyek';
  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date());
  if (type === 'dp') return `Uang Muka (DP) — ${title}`;
  if (type === 'termin') return `Termin Pengerjaan — ${title}`;
  if (type === 'pelunasan') return `Pelunasan Akhir — ${title} (Serah Terima & Go-Live)`;
  if (type === 'pemeliharaan') return `Pemeliharaan & Hosting Bulanan (${monthLabel}) — ${title}`;
  return `Tagihan — ${title}`;
}

/**
 * Halaman Formulir Khusus Terbitkan Invoice (/admin/tagihan/baru)
 * Mendukung auto-fill cerdas berdasarkan proyek & sisa nilai kontrak agar tidak bingung mengisi.
 */
export function AdminInvoiceForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedProjectId = searchParams.get('projectId') || '';
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [projectDetail, setProjectDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const [manualDesc, setManualDesc] = useState(false);
  const [form, setForm] = useState({
    project_id: preselectedProjectId,
    invoice_type: 'termin',
    description: '',
    amount: 0,
    due_days: 7,
  });

  useEffect(() => {
    api.get('/api/projects').then((d) => {
      const list = (d.projects || []).filter((p) => p.status !== 'dibatalkan');
      setProjects(list);
      const initial = list.find((p) => p.id === preselectedProjectId) || list[0];
      if (initial) {
        setForm((f) => ({ ...f, project_id: initial.id }));
      }
    });
  }, [preselectedProjectId]);

  useEffect(() => {
    if (!form.project_id) {
      setProjectDetail(null);
      return;
    }
    let active = true;
    api
      .get(`/api/projects/${form.project_id}`)
      .then((detail) => {
        if (!active) return;
        setProjectDetail(detail);
        const proj = detail.project;
        const coreInvoices = (detail.invoices || []).filter(
          (i) => i.invoice_type !== 'pemeliharaan' && ['belum_dibayar', 'menunggu_pembayaran', 'lunas'].includes(i.status)
        );
        const reserved = coreInvoices.reduce((acc, i) => acc + Number(i.amount || 0), 0);
        const maxBillable = Math.max(0, Number(proj.total_value || 0) - reserved);
        const nextStage = detail.paymentPlan?.nextPayment;

        // Pilih jenis & nominal otomatis sesuai tahap berikutnya
        let nextType = nextStage?.invoiceType && nextStage.invoiceType !== 'paket' ? nextStage.invoiceType : 'pelunasan';
        if (maxBillable === 0) nextType = 'pemeliharaan';
        const suggestedAmount =
          nextType === 'pemeliharaan'
            ? 750000
            : nextStage?.amount && nextStage.amount <= maxBillable
              ? nextStage.amount
              : maxBillable || Number(proj.total_value || 0);

        setManualDesc(false);
        setForm((prev) => ({
          ...prev,
          invoice_type: nextType,
          amount: suggestedAmount,
          description: buildDefaultDescription(nextType, proj.title),
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [form.project_id]);

  const selectedProject = projectDetail?.project || projects.find((p) => p.id === form.project_id);
  const coreReserved = (projectDetail?.invoices || [])
    .filter((i) => i.invoice_type !== 'pemeliharaan' && ['belum_dibayar', 'menunggu_pembayaran', 'lunas'].includes(i.status))
    .reduce((acc, i) => acc + Number(i.amount || 0), 0);
  const maxBillable = Math.max(0, Number(selectedProject?.total_value || 0) - coreReserved);
  const previewDueDate = new Date(Date.now() + Number(form.due_days || 7) * 86400000);

  const handleTypeChange = (nextType) => {
    const suggestedAmount =
      nextType === 'pemeliharaan'
        ? 750000
        : nextType === 'pelunasan' && maxBillable > 0
          ? maxBillable
          : nextType === 'dp' && maxBillable > 0
            ? Math.min(maxBillable, Math.round(Number(selectedProject?.total_value || 0) * 0.4))
            : nextType === 'termin' && maxBillable > 0
              ? Math.min(maxBillable, Math.round(Number(selectedProject?.total_value || 0) * 0.4))
              : form.amount;

    setForm((prev) => ({
      ...prev,
      invoice_type: nextType,
      amount: suggestedAmount || prev.amount,
      description: manualDesc ? prev.description : buildDefaultDescription(nextType, selectedProject?.title),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/billing/admin/invoices', form);
      toast.success('Invoice baru berhasil diterbitkan! Silakan kirim tautan bayar ke WhatsApp klien.');
      navigate(res?.invoice?.id ? `/admin/tagihan?baru=${res.invoice.id}` : '/admin/tagihan');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <DocumentHead title="Terbitkan Invoice Baru | Dasbor Admin" />

      <div>
        <Link to="/admin/tagihan" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Tagihan
        </Link>
        <h2 className="mt-2 text-2xl font-extrabold text-slate-900">Terbitkan Invoice Proyek Baru</h2>
        <p className="mt-1 text-xs text-slate-500">
          Pilih proyek dan jenis tagihan — deskripsi dan sisa nominal otomatis terisi untuk Anda.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-5 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Pilih Proyek *</label>
            <select
              required
              className="input-field"
              value={form.project_id}
              onChange={(e) => setForm({ ...form, project_id: e.target.value })}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_code} — {p.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field">Jenis Tagihan</label>
            <select
              className="input-field"
              value={form.invoice_type}
              onChange={(e) => handleTypeChange(e.target.value)}
            >
              <option value="dp">DP (Uang Muka)</option>
              <option value="termin">Termin (Tahap Tengah)</option>
              <option value="pelunasan">Pelunasan Akhir</option>
              <option value="pemeliharaan">Pemeliharaan Bulanan</option>
            </select>
          </div>
        </div>

        {/* Ringkasan Sisa Nilai Kontrak Otomatis */}
        {selectedProject && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-[#FAF7F2] px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-[#1F1610]">
              <Sparkles className="h-4 w-4 text-brand-700 shrink-0" />
              <span>
                Nilai kontrak: <strong className="tabular-nums">{formatIDR(selectedProject.total_value)}</strong> • Sudah ditagih:{' '}
                <strong className="tabular-nums">{formatIDR(coreReserved)}</strong> • Sisa bisa ditagihkan:{' '}
                <strong className="tabular-nums text-brand-700">{formatIDR(maxBillable)}</strong>
              </span>
            </div>
            {form.invoice_type !== 'pemeliharaan' && maxBillable > 0 && (
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, amount: maxBillable }))}
                className="rounded-full bg-white border border-brand-200 px-3 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-50"
              >
                Isi Sisa ({formatIDR(maxBillable)})
              </button>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label-field">Deskripsi Tagihan *</label>
            <input
              required
              className="input-field"
              placeholder="Contoh: Termin 40% — Fitur Inti Selesai"
              value={form.description}
              onChange={(e) => {
                setManualDesc(true);
                setForm({ ...form, description: e.target.value });
              }}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Muncul di halaman tagihan klien &amp; tercetak di Kwitansi PDF.
            </p>
          </div>
          <div>
            <label className="label-field">Nominal (IDR) *</label>
            <input
              required
              min={1}
              type="number"
              className="input-field tabular-nums font-bold"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
            />
          </div>
        </div>

        <div>
          <label className="label-field">Batas Jatuh Tempo Pembayaran</label>
          <div className="flex flex-wrap items-center gap-2">
            {DUE_PRESETS.map((preset) => (
              <button
                key={preset.days}
                type="button"
                onClick={() => setForm((f) => ({ ...f, due_days: preset.days }))}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  Number(form.due_days) === preset.days
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300'
                }`}
              >
                {preset.label}
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={60}
              className="input-field w-24 py-1.5 text-xs"
              value={form.due_days}
              onChange={(e) => setForm({ ...form, due_days: Number(e.target.value) })}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Batas bayar klien: <strong className="text-slate-800">{formatDateID(previewDueDate)}</strong> (otomatis kedaluwarsa jika melewati tanggal ini).
          </p>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <button type="submit" disabled={saving || !form.project_id || Number(form.amount) <= 0} className="btn-primary px-6 py-2.5 text-xs">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Terbitkan &amp; Kirim ke Klien
          </button>
          <Link to="/admin/tagihan" className="btn-secondary px-5 py-2.5 text-xs">Batal</Link>
        </div>
      </form>
    </div>
  );
}
