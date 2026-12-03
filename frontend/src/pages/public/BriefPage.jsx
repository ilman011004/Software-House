import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calculator, CheckCircle2, Upload, ShieldCheck, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { DocumentHead } from '../../components/seo/DocumentHead';

const SUBTYPES = {
  website: [
    { value: 'landing_page', label: 'Landing Page Promosi' },
    { value: 'company_profile', label: 'Website Company Profile' },
    { value: 'toko_online', label: 'Toko Online + Midtrans' },
  ],
  mobile: [
    { value: 'android_only', label: 'Android Saja' },
    { value: 'android_ios', label: 'Android & iOS (Dual Platform)' },
  ],
  custom_system: [{ value: 'default', label: 'ERP / Sistem Sekolah / Sistem Internal' }],
  uiux: [{ value: 'default', label: 'Riset, Wireframe & High-Fidelity Figma' }],
  maintenance: [{ value: 'default', label: 'Pemeliharaan & Cloud Hosting Bulanan' }],
};

export function BriefPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const initialCat = searchParams.get('kategori') || 'website';

  const [featureOptions, setFeatureOptions] = useState([]);
  const [estimate, setEstimate] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState(null);

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    company_name: user?.company_name || '',
    persona: user?.persona && user.persona !== 'internal' ? user.persona : 'umkm',
    service_category: ['website', 'mobile', 'custom_system', 'uiux', 'maintenance'].includes(initialCat) ? initialCat : 'website',
    sub_type: SUBTYPES[initialCat]?.[0]?.value || 'company_profile',
    urgency: 'standar',
    features_selected: [],
    project_title: '',
    requirements: '',
    budget_range: '',
    target_deadline: '',
    referral_code_used: '',
    pdp_consent: false,
  });

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
        company_name: prev.company_name || user.company_name || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    api.get('/api/leads/estimator-options').then((d) => setFeatureOptions(d.features || []));
  }, []);

  // F-05: Live auto price range estimate whenever parameters change
  useEffect(() => {
    api
      .post('/api/leads/estimate', {
        service_category: form.service_category,
        sub_type: form.sub_type,
        features: form.features_selected,
        urgency: form.urgency,
        persona: form.persona,
      })
      .then((d) => setEstimate(d.estimate))
      .catch(() => {});
  }, [form.service_category, form.sub_type, form.features_selected, form.urgency, form.persona]);

  const toggleFeature = (key) => {
    setForm((prev) => {
      const exists = prev.features_selected.includes(key);
      return {
        ...prev,
        features_selected: exists
          ? prev.features_selected.filter((k) => k !== key)
          : [...prev.features_selected, key],
      };
    });
  };

  const handleCategoryChange = (cat) => {
    setForm((prev) => ({
      ...prev,
      service_category: cat,
      sub_type: SUBTYPES[cat]?.[0]?.value || 'default',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.pdp_consent) {
      setError('Mohon centang persetujuan privasi data sesuai UU PDP No. 27/2022.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'features_selected') {
          fd.append(k, JSON.stringify(v));
        } else {
          fd.append(k, String(v));
        }
      });
      if (file) fd.append('attachment', file);

      const res = await api.upload('/api/leads/brief', fd);
      setSubmittedResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
          <p className="mt-3 font-mono text-xs font-bold text-brand-700">{submittedResult.lead.lead_code}</p>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">Brief Proyek Berhasil Dikirim!</h1>
          <p className="mt-2 text-sm text-slate-600">
            Tim sales &amp; solusi kami akan meninjau brief Anda dan mengirim dokumen penawaran resmi maksimal 1 hari kerja lewat email &amp; WhatsApp.
          </p>

          <div className="mt-6 rounded-xl border border-brand-200 bg-brand-50/70 p-5 text-left">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-800">Estimasi Awal Otomatis</p>
            <p className="mt-1 tabular-nums text-2xl font-extrabold text-brand-900">
              {formatIDR(submittedResult.estimate.minPrice)} – {formatIDR(submittedResult.estimate.maxPrice)}
            </p>
            <p className="mt-1 text-xs text-brand-800">
              Perkiraan durasi: ~{submittedResult.estimate.estimatedDays} hari kerja • {submittedResult.estimate.recommendedMechanism}
            </p>
          </div>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {user ? (
              <Link to="/portal" className="btn-primary">Buka Portal Klien</Link>
            ) : (
              <Link to="/daftar" className="btn-primary">Buat Akun Portal Klien</Link>
            )}
            <Link to="/" className="btn-secondary">Kembali ke Beranda</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <DocumentHead
        title="Kirim Brief Proyek & Kalkulator Estimasi Harga"
        description="Isi formulir brief proyek website, aplikasi mobile, atau sistem custom dan dapatkan estimasi rentang harga Rupiah otomatis secara instan."
      />

      <section className="border-b border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Formulir Brief &amp; Estimasi Otomatis</p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Ceritakan Kebutuhan Proyek Anda</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Estimasi rentang biaya di sebelah kanan akan menyesuaikan secara otomatis berdasarkan kategori layanan, fitur tambahan, dan target waktu Anda.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Form Left */}
          <form onSubmit={handleSubmit} className="card space-y-6 p-6 sm:p-8 lg:col-span-8">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">1. Profil &amp; Kategori Layanan</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {[
                  { id: 'umkm', label: 'Pemilik UMKM', desc: 'Toko / jasa lokal' },
                  { id: 'startup', label: 'Founder Startup', desc: 'MVP & produk digital' },
                  { id: 'enterprise', label: 'Perusahaan / Instansi', desc: 'Sistem custom & SLA' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, persona: p.id }))}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      form.persona === p.id
                        ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-200'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-bold text-slate-900">{p.label}</p>
                    <p className="text-xs text-slate-500">{p.desc}</p>
                  </button>
                ))}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Kategori Layanan *</label>
                  <select
                    className="input-field"
                    value={form.service_category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                  >
                    <option value="website">Website (Landing Page / Company Profile / Toko Online)</option>
                    <option value="mobile">Aplikasi Mobile (Android / iOS)</option>
                    <option value="custom_system">Sistem Custom (ERP / Sekolah / Internal)</option>
                    <option value="uiux">Desain UI/UX &amp; Prototipe</option>
                    <option value="maintenance">Pemeliharaan, Hosting &amp; Dukungan</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Tipe Spesifik</label>
                  <select
                    className="input-field"
                    value={form.sub_type}
                    onChange={(e) => setForm((f) => ({ ...f, sub_type: e.target.value }))}
                  >
                    {(SUBTYPES[form.service_category] || SUBTYPES.website).map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <h2 className="text-base font-extrabold text-slate-900">2. Fitur Tambahan (Opsional)</h2>
              <p className="mt-1 text-xs text-slate-500">Pilih fitur yang relevan agar estimasi awal semakin akurat:</p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {featureOptions.map((feat) => {
                  const checked = form.features_selected.includes(feat.key);
                  return (
                    <label
                      key={feat.key}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition ${
                        checked ? 'border-brand-600 bg-brand-50/70' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFeature(feat.key)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700"
                      />
                      <div>
                        <p className="font-semibold text-slate-900">{feat.label}</p>
                        <p className="tabular-nums text-[11px] text-slate-500">+{formatIDR(feat.min)} – {formatIDR(feat.max)}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <h2 className="text-base font-extrabold text-slate-900">3. Detail Kebutuhan, Anggaran &amp; Tenggat</h2>
              <div className="mt-4 space-y-4">
                <div>
                  <label className="label-field">Judul Singkat Proyek *</label>
                  <input
                    required
                    className="input-field"
                    placeholder="Contoh: Toko Online Produk Herbal + Pembayaran Midtrans"
                    value={form.project_title}
                    onChange={(e) => setForm((f) => ({ ...f, project_title: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label-field">Deskripsi Kebutuhan &amp; Tujuan Bisnis *</label>
                  <textarea
                    required
                    rows={4}
                    className="input-field"
                    placeholder="Ceritakan alur pengguna yang diinginkan, masalah yang ingin diselesaikan, atau referensi website/aplikasi..."
                    value={form.requirements}
                    onChange={(e) => setForm((f) => ({ ...f, requirements: e.target.value }))}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="label-field">Perkiraan Anggaran</label>
                    <input
                      className="input-field"
                      placeholder="Contoh: Rp 10 - 15 jt"
                      value={form.budget_range}
                      onChange={(e) => setForm((f) => ({ ...f, budget_range: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="label-field">Target Tenggat</label>
                    <input
                      className="input-field"
                      placeholder="Contoh: 1 bulan / Q1"
                      value={form.target_deadline}
                      onChange={(e) => setForm((f) => ({ ...f, target_deadline: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="label-field">Prioritas Waktu</label>
                    <select
                      className="input-field"
                      value={form.urgency}
                      onChange={(e) => setForm((f) => ({ ...f, urgency: e.target.value }))}
                    >
                      <option value="fleksibel">Fleksibel</option>
                      <option value="standar">Standar</option>
                      <option value="cepat">Dipercepat (+20%)</option>
                      <option value="mendesak">Mendesak (+35%)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label-field">Lampiran Dokumen Brief / Mockup (Opsional, maks 15 MB)</label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 hover:bg-slate-100">
                    <Upload className="h-4 w-4 text-brand-700" />
                    <span className="truncate">{file ? file.name : 'Pilih file PDF, gambar, DOCX, atau ZIP...'}</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <h2 className="text-base font-extrabold text-slate-900">4. Informasi Kontak Anda</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Nama Lengkap *</label>
                  <input required className="input-field" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                </div>
                <div>
                  <label className="label-field">Email Aktif *</label>
                  <input required type="email" className="input-field" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
                </div>
                <div>
                  <label className="label-field">Nomor WhatsApp *</label>
                  <input required className="input-field" placeholder="0812xxxx / 62812xxxx" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
                </div>
                <div>
                  <label className="label-field">Nama Usaha / Perusahaan</label>
                  <input className="input-field" value={form.company_name} onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))} />
                </div>
                <div className="sm:col-span-2">
                  <label className="label-field">Kode Referral (Opsional)</label>
                  <input className="input-field" placeholder="Masukkan kode referral jika ada" value={form.referral_code_used} onChange={(e) => setForm((f) => ({ ...f, referral_code_used: e.target.value }))} />
                </div>
              </div>

              <label className="mt-5 flex items-start gap-2.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={form.pdp_consent}
                  onChange={(e) => setForm((f) => ({ ...f, pdp_consent: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700"
                />
                <span>
                  Saya menyetujui pemrosesan data brief &amp; kontak untuk keperluan penawaran sesuai{' '}
                  <Link to="/legal/privasi" className="font-semibold text-brand-700 underline">
                    Kebijakan Privasi (UU PDP No. 27 Tahun 2022)
                  </Link>.
                </span>
              </label>

              {error && <p className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

              <button type="submit" disabled={submitting} className="btn-primary mt-6 w-full py-3.5 text-base">
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
                Kirim Brief &amp; Minta Penawaran Resmi
              </button>
            </div>
          </form>

          {/* Sticky Estimator Panel Right (F-05) */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
            <div className="card overflow-hidden border-brand-200 shadow-md">
              <div className="bg-brand-700 px-5 py-4 text-white">
                <div className="flex items-center gap-2">
                  <Calculator className="h-5 w-5" />
                  <h3 className="text-sm font-bold">Estimasi Harga Awal Otomatis</h3>
                </div>
                <p className="mt-1 text-xs text-brand-100">Dihitung real-time dari pilihan Anda</p>
              </div>
              <div className="p-5">
                {estimate ? (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Rentang Investasi</p>
                    <p className="mt-1 tabular-nums text-2xl font-extrabold text-slate-900">
                      {formatIDR(estimate.minPrice)}
                    </p>
                    <p className="tabular-nums text-sm font-bold text-slate-500">
                      s/d {formatIDR(estimate.maxPrice)}
                    </p>

                    <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Estimasi Durasi</span>
                        <span className="font-bold text-slate-900">~{estimate.estimatedDays} hari kerja</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">DP 40% (mulai)</span>
                        <span className="tabular-nums font-bold text-brand-700">{formatIDR(estimate.paymentBreakdownMin.dp.amount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Termin 40% (mulai)</span>
                        <span className="tabular-nums font-semibold text-slate-700">{formatIDR(estimate.paymentBreakdownMin.termin.amount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Pelunasan 20%</span>
                        <span className="tabular-nums font-semibold text-slate-700">{formatIDR(estimate.paymentBreakdownMin.pelunasan.amount)}</span>
                      </div>
                    </div>

                    <div className="mt-4 rounded-lg border border-brand-100 bg-brand-50/70 p-3 text-xs text-brand-900">
                      <p className="font-bold flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5" /> Rekomendasi Mekanisme:
                      </p>
                      <p className="mt-1">{estimate.recommendedMechanism}</p>
                    </div>

                    <p className="mt-4 text-[11px] leading-relaxed text-slate-500">{estimate.note}</p>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">Menghitung estimasi...</p>
                )}
              </div>
            </div>

            <div className="card p-5 text-xs text-slate-600 space-y-2">
              <p className="flex items-center gap-2 font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Jaminan Keamanan Brief Anda
              </p>
              <p>Dokumen dan ide bisnis Anda dijaga kerahasiaannya. Jika dibutuhkan NDA terpisah untuk instansi/perusahaan, sebutkan di deskripsi brief.</p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
