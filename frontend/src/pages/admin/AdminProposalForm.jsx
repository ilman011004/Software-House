import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Sparkles, Save, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { DocumentHead } from '../../components/seo/DocumentHead';

const PROPOSAL_TEMPLATES = {
  landing: {
    label: 'Template Landing Page',
    deliverables:
      '1 Halaman Landing Page Responsif (HP & Laptop)\nCopywriting & Tombol Chat WhatsApp\nOptimasi Kecepatan & SEO Dasar\nGaransi Perbaikan Bug 30 Hari',
    milestones: [
      { title: 'Desain Tampilan Awal', description: 'Pembuatan konsep tata letak & warna sesuai brand', duration_days: 3, payment_percentage: 0 },
      { title: 'Pembuatan Website & Go-Live', description: 'Pengembangan halaman, pemasangan domain & serah terima', duration_days: 4, payment_percentage: 60 },
    ],
    duration_days: 7,
  },
  compro: {
    label: 'Template Company Profile',
    deliverables:
      'Website Company Profile (Hingga 6 Halaman)\nPanel Admin (CMS) untuk Ubah Konten & Artikel\nFormulir Kontak & Tombol WhatsApp\nOptimasi SEO Dasar & Sertifikat SSL HTTPS\nPelatihan Singkat & Garansi Bug 30 Hari',
    milestones: [
      { title: 'Desain UI/UX & Struktur Halaman', description: 'Perancangan tampilan beranda, layanan, dan portofolio', duration_days: 4, payment_percentage: 0 },
      { title: 'Pengembangan Website & CMS', description: 'Implementasi seluruh halaman & panel ubah konten', duration_days: 7, payment_percentage: 40 },
      { title: 'Review, Revisi & Go-Live', description: 'Pengujian di HP & desktop, pasang domain, dan serah terima', duration_days: 3, payment_percentage: 20 },
    ],
    duration_days: 14,
  },
  custom: {
    label: 'Template Toko Online / Custom',
    deliverables:
      'Desain UI/UX Responsif Desktop & Mobile\nPengembangan Frontend, Backend API & Database PostgreSQL\nIntegrasi Pembayaran Midtrans (QRIS / Virtual Account)\nDasbor Admin Pengelolaan Data\nPelatihan Penggunaan & Garansi Bug 30 Hari',
    milestones: [
      { title: 'Desain UI/UX & Arsitektur', description: 'Wireframe, desain final & skema database', duration_days: 7, payment_percentage: 0 },
      { title: 'Pengembangan Fitur Inti', description: 'Implementasi modul utama & integrasi pembayaran Midtrans', duration_days: 16, payment_percentage: 40 },
      { title: 'UAT, Deploy & Serah Terima', description: 'Pengujian akhir, go-live & penyerahan source code', duration_days: 7, payment_percentage: 20 },
    ],
    duration_days: 30,
  },
};

function makeEmptyForm(fromLead) {
  const preferLunas = fromLead?.payment_preference === 'lunas';
  return {
    lead_id: fromLead?.id || null,
    client_name: fromLead?.name || '',
    client_email: fromLead?.email || '',
    client_company: fromLead?.company_name || '',
    title: fromLead?.project_title || '',
    service_category: fromLead?.service_category || 'website',
    scope_summary: '',
    deliverablesText: '',
    total_price: fromLead?.estimated_min_price || 5000000,
    duration_days: 14,
    dp_percentage: preferLunas ? 100 : 40,
    termin_percentage: preferLunas ? 0 : 40,
    pelunasan_percentage: preferLunas ? 0 : 20,
    milestones_plan: [{ title: '', description: '', duration_days: 7, payment_percentage: 0 }],
  };
}

/**
 * Halaman Formulir Khusus Buat / Edit Penawaran (/admin/penawaran/baru & /admin/penawaran/:id/edit)
 */
export function AdminProposalForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const fromLead = location.state?.fromLead;

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(() => makeEmptyForm(fromLead));

  useEffect(() => {
    if (!isEdit) return;
    api
      .get('/api/leads/admin/proposals')
      .then((d) => {
        const p = (d.proposals || []).find((row) => String(row.id) === String(id));
        if (!p) {
          toast.error('Penawaran tidak ditemukan.');
          navigate('/admin/penawaran');
          return;
        }
        setForm({
          lead_id: p.lead_id || null,
          client_name: p.client_name,
          client_email: p.client_email,
          client_company: p.client_company || '',
          title: p.title,
          service_category: p.service_category || 'website',
          scope_summary: p.scope_summary || '',
          deliverablesText: Array.isArray(p.deliverables) ? p.deliverables.join('\n') : '',
          total_price: p.total_price,
          duration_days: p.duration_days,
          dp_percentage: p.dp_percentage,
          termin_percentage: p.termin_percentage,
          pelunasan_percentage: p.pelunasan_percentage,
          milestones_plan:
            Array.isArray(p.milestones_plan) && p.milestones_plan.length > 0
              ? p.milestones_plan
              : [{ title: '', description: '', duration_days: 7, payment_percentage: 0 }],
        });
      })
      .finally(() => setLoading(false));
  }, [id, isEdit, navigate, toast]);

  const applyTemplate = (tplKey) => {
    const tpl = PROPOSAL_TEMPLATES[tplKey];
    if (!tpl) return;
    setForm((prev) => ({
      ...prev,
      deliverablesText: tpl.deliverables,
      milestones_plan: tpl.milestones.map((m) => ({ ...m })),
      duration_days: tpl.duration_days,
    }));
    toast.info(`${tpl.label} diterapkan — silakan sesuaikan lagi bila perlu.`);
  };

  const updateMilestone = (idx, field, value) => {
    setForm((prev) => {
      const next = prev.milestones_plan.map((m, i) => (i === idx ? { ...m, [field]: value } : m));
      const totalDays = next.reduce((acc, m) => acc + Number(m.duration_days || 0), 0);
      return { ...prev, milestones_plan: next, duration_days: totalDays || prev.duration_days };
    });
  };

  const addMilestoneRow = () => {
    setForm((prev) => ({
      ...prev,
      milestones_plan: [...prev.milestones_plan, { title: '', description: '', duration_days: 7, payment_percentage: 0 }],
    }));
  };

  const removeMilestoneRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      milestones_plan: prev.milestones_plan.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const deliverables = form.deliverablesText.split('\n').map((s) => s.trim()).filter(Boolean);
    if (deliverables.length === 0) {
      setError('Tuliskan minimal 1 hasil pekerjaan (deliverables) yang Anda tawarkan.');
      return;
    }
    setSaving(true);
    try {
      if (isEdit) {
        await api.put(`/api/leads/admin/proposals/${id}`, { ...form, deliverables });
        toast.success('Penawaran berhasil diperbarui!');
      } else {
        const res = await api.post('/api/leads/admin/proposals', { ...form, deliverables });
        toast.success(`Penawaran ${res.proposal.proposal_number} terkirim ke ${form.client_email}!`);
      }
      navigate('/admin/penawaran');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const dpAmt = Math.round((Number(form.total_price || 0) * form.dp_percentage) / 100);
  const terminAmt = Math.round((Number(form.total_price || 0) * form.termin_percentage) / 100);
  const pelunasanAmt = Number(form.total_price || 0) - dpAmt - terminAmt;

  return (
    <div className="max-w-4xl space-y-6">
      <DocumentHead title={`${isEdit ? 'Edit' : 'Buat'} Penawaran | Dasbor Admin`} />

      <div>
        <Link to="/admin/penawaran" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Penawaran
        </Link>
        <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
          {isEdit ? 'Edit Penawaran Resmi' : 'Buat Penawaran Resmi Baru'}
        </h2>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Memuat data penawaran...</div>
      ) : (
        <form onSubmit={handleSubmit} className="card space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-slate-900">Rincian Penawaran</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Sparkles className="h-3.5 w-3.5 text-brand-600" /> Bantu isi cepat (opsional):
              </span>
              {Object.entries(PROPOSAL_TEMPLATES).map(([key, tpl]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyTemplate(key)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {fromLead?.requirements && !isEdit && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
              <p className="font-bold">Catatan Kebutuhan dari Pembeli ({fromLead.name} — {fromLead.company_name}):</p>
              <p className="mt-1 whitespace-pre-line text-amber-900">{fromLead.requirements}</p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label-field">Nama Klien *</label>
              <input required disabled={isEdit} className="input-field" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Email Klien *</label>
              <input required disabled={isEdit} type="email" className="input-field" value={form.client_email} onChange={(e) => setForm({ ...form, client_email: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Perusahaan / Usaha</label>
              <input disabled={isEdit} className="input-field" value={form.client_company} onChange={(e) => setForm({ ...form, client_company: e.target.value })} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label-field">Judul Penawaran / Proyek *</label>
              <input required className="input-field" placeholder="Contoh: Pembuatan Website Company Profile PT Maju Bersama" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Kategori</label>
              <select className="input-field" value={form.service_category} onChange={(e) => setForm({ ...form, service_category: e.target.value })}>
                <option value="website">Website</option>
                <option value="mobile">Aplikasi Mobile</option>
                <option value="custom_system">Sistem Custom</option>
                <option value="uiux">Desain UI/UX</option>
                <option value="maintenance">Pemeliharaan</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-field">Ringkasan Lingkup Pekerjaan *</label>
            <textarea required rows={3} className="input-field" placeholder="Jelaskan secara jelas apa yang akan Anda kerjakan untuk klien ini..." value={form.scope_summary} onChange={(e) => setForm({ ...form, scope_summary: e.target.value })} />
          </div>

          <div>
            <label className="label-field">Hasil Pekerjaan / Deliverables (1 per baris) *</label>
            <textarea required rows={4} className="input-field font-mono text-xs" placeholder={'Desain tampilan responsif HP & Laptop\nHalaman Beranda, Tentang, Layanan, Kontak'} value={form.deliverablesText} onChange={(e) => setForm({ ...form, deliverablesText: e.target.value })} />
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Tahapan Pengerjaan ({form.milestones_plan.length} Tahap)
              </label>
              <button type="button" onClick={addMilestoneRow} className="btn-secondary px-3 py-1 text-xs">
                <Plus className="h-3.5 w-3.5" /> Tambah Tahap
              </button>
            </div>
            {form.milestones_plan.map((m, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-12">
                <input required placeholder={`Nama Tahap ${idx + 1}`} className="input-field py-1.5 text-xs sm:col-span-4" value={m.title} onChange={(e) => updateMilestone(idx, 'title', e.target.value)} />
                <input placeholder="Rincian pekerjaan di tahap ini" className="input-field py-1.5 text-xs sm:col-span-5" value={m.description} onChange={(e) => updateMilestone(idx, 'description', e.target.value)} />
                <div className="flex items-center gap-1.5 sm:col-span-3">
                  <input required type="number" min={1} className="input-field py-1.5 text-xs" value={m.duration_days} onChange={(e) => updateMilestone(idx, 'duration_days', Number(e.target.value))} />
                  <span className="text-xs text-slate-500">hr</span>
                  {form.milestones_plan.length > 1 && (
                    <button type="button" onClick={() => removeMilestoneRow(idx)} className="rounded p-1.5 text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">Skema Pembayaran Midtrans</label>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setForm((f) => ({ ...f, dp_percentage: 100, termin_percentage: 0, pelunasan_percentage: 0 }))} className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${form.dp_percentage === 100 ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-600'}`}>
                  Lunas (100%)
                </button>
                <button type="button" onClick={() => setForm((f) => ({ ...f, dp_percentage: 50, termin_percentage: 0, pelunasan_percentage: 50 }))} className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${form.dp_percentage === 50 && form.pelunasan_percentage === 50 ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-600'}`}>
                  DP 50% + Pelunasan 50%
                </button>
                <button type="button" onClick={() => setForm((f) => ({ ...f, dp_percentage: 40, termin_percentage: 40, pelunasan_percentage: 20 }))} className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${form.dp_percentage === 40 && form.termin_percentage === 40 ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-600'}`}>
                  Bertahap 40 / 40 / 20
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-5">
              <div className="sm:col-span-2">
                <label className="label-field">Total Harga Deal (IDR) *</label>
                <input required type="number" className="input-field tabular-nums" value={form.total_price} onChange={(e) => setForm({ ...form, total_price: Number(e.target.value) })} />
              </div>
              <div>
                <label className="label-field">Durasi (Hari)</label>
                <input required type="number" className="input-field" value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })} />
              </div>
              <div>
                <label className="label-field">DP % / Termin %</label>
                <div className="flex gap-1">
                  <input type="number" className="input-field px-2" value={form.dp_percentage} onChange={(e) => setForm({ ...form, dp_percentage: Number(e.target.value) })} />
                  <input type="number" className="input-field px-2" value={form.termin_percentage} onChange={(e) => setForm({ ...form, termin_percentage: Number(e.target.value) })} />
                </div>
              </div>
              <div>
                <label className="label-field">Pelunasan %</label>
                <input type="number" className="input-field" value={form.pelunasan_percentage} onChange={(e) => setForm({ ...form, pelunasan_percentage: Number(e.target.value) })} />
              </div>
            </div>
          </div>

          <div className="grid gap-2 rounded-xl border border-brand-100 bg-brand-50/70 p-3.5 text-xs sm:grid-cols-3">
            <div>{form.dp_percentage === 100 ? 'Bayar Lunas (100%)' : `DP (${form.dp_percentage}%)`}: <strong className="tabular-nums text-brand-800">{formatIDR(dpAmt)}</strong></div>
            {form.termin_percentage > 0 && <div>Termin ({form.termin_percentage}%): <strong className="tabular-nums text-slate-900">{formatIDR(terminAmt)}</strong></div>}
            {form.pelunasan_percentage > 0 && <div>Pelunasan ({form.pelunasan_percentage}%): <strong className="tabular-nums text-slate-900">{formatIDR(pelunasanAmt)}</strong></div>}
          </div>

          {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}

          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
            <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5 text-xs">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isEdit ? 'Simpan Perubahan Penawaran' : 'Simpan & Kirim Tautan ke Klien'}
            </button>
            <Link to="/admin/penawaran" className="btn-secondary px-5 py-2.5 text-xs">Batal</Link>
          </div>
        </form>
      )}
    </div>
  );
}
