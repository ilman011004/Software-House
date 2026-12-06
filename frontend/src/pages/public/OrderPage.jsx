import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2,
  Calculator,
  CheckCircle2,
  Upload,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Loader2,
  UserCheck,
  CalendarClock,
  Wallet,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';
import { EASE_PREMIUM } from '../../components/motion/MotionPrimitives';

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
  uiux: [{ value: 'default', label: 'Riset, Wireframe & Desain Figma' }],
  maintenance: [{ value: 'default', label: 'Pemeliharaan & Cloud Hosting Bulanan' }],
};

/**
 * Halaman Pemesanan Terpadu (Isi Biodata Usaha/PT Dulu — TIDAK Langsung Ditagih Bayar!)
 * Dipakai untuk semua paket (/pesan/:slug) maupun pemesanan custom (/pesan).
 */
export function OrderPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();

  const initialCat = searchParams.get('kategori') || 'website';

  const [selectedPkg, setSelectedPkg] = useState(null);
  const [featureOptions, setFeatureOptions] = useState([]);
  const [estimate, setEstimate] = useState(null);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    company_name: user?.company_name || '',
    business_field: '',
    city: '',
    desired_domain: '',
    persona: user?.persona && user.persona !== 'internal' ? user.persona : 'umkm',
    service_category: ['website', 'mobile', 'custom_system', 'uiux', 'maintenance'].includes(initialCat) ? initialCat : 'website',
    sub_type: SUBTYPES[initialCat]?.[0]?.value || 'company_profile',
    urgency: 'standar',
    features_selected: [],
    project_title: '',
    requirements: '',
    budget_range: '',
    target_deadline: '',
    payment_preference: 'dp',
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

  useEffect(() => {
    if (!slug) {
      setSelectedPkg(null);
      return;
    }
    api
      .get(`/api/content/packages/${slug}`)
      .then((d) => {
        const pkg = d.pkg;
        setSelectedPkg(pkg);
        const sub =
          pkg.slug === 'landing-page'
            ? 'landing_page'
            : pkg.slug === 'website-company-profile'
            ? 'company_profile'
            : pkg.slug === 'toko-online-midtrans'
            ? 'toko_online'
            : pkg.slug === 'aplikasi-mobile-android'
            ? 'android_only'
            : pkg.slug === 'aplikasi-mobile-android-ios'
            ? 'android_ios'
            : 'default';
        setForm((prev) => ({
          ...prev,
          service_category: pkg.category,
          sub_type: sub,
          project_title: prev.project_title || `Pemesanan ${pkg.name}`,
          budget_range: formatIDR(pkg.price),
        }));
      })
      .catch(() => setSelectedPkg(null));
  }, [slug]);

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
        features_selected: exists ? prev.features_selected.filter((k) => k !== key) : [...prev.features_selected, key],
      };
    });
  };

  const handleCategoryChange = (cat) => {
    setSelectedPkg(null);
    setForm((prev) => ({
      ...prev,
      service_category: cat,
      sub_type: SUBTYPES[cat]?.[0]?.value || 'default',
    }));
  };

  const handleSubmitOrder = async (e) => {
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
        fd.append(k, k === 'features_selected' ? JSON.stringify(v) : String(v));
      });
      if (selectedPkg?.slug) fd.append('package_slug', selectedPkg.slug);
      if (file) fd.append('attachment', file);

      const res = await api.upload('/api/leads/brief', fd);
      setSubmittedData(res);
      toast.success('Pesanan & biodata perusahaan berhasil dikirim!');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Halaman konfirmasi setelah biodata dan pesanan berhasil dikirim.
  if (submittedData) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_PREMIUM }}
          className="card p-6 sm:p-8 text-center"
        >
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
          <p className="mt-3 font-mono text-xs font-bold text-brand-700">KODE PESANAN: {submittedData.lead.lead_code}</p>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">Biodata &amp; Pesanan Berhasil Dikirim!</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Terima kasih, <strong>{submittedData.lead.name}</strong> ({submittedData.lead.company_name || 'usaha Anda'}). Data usaha &amp; kebutuhan Anda sudah masuk ke tim kami. Anda <strong>belum perlu membayar sekarang</strong>. Tim akan mengonfirmasi lingkup dan nilai final; penawaran resmi bersifat opsional. Setelah pesanan disetujui, proyek masuk ke tahap pengerjaan.
          </p>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Nama PT / Usaha</span>
              <span className="font-bold text-slate-900">{submittedData.lead.company_name || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Pesanan</span>
              <span className="font-bold text-slate-900">{submittedData.lead.project_title}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Pilihan Pembayaran</span>
              <span className="font-bold text-slate-900">
                {submittedData.lead.payment_preference === 'lunas'
                  ? 'Bayar Langsung Lunas (100%)'
                  : 'Bayar DP Dulu (Bertahap)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Estimasi Harga</span>
              <span className="tabular-nums font-extrabold text-brand-700">
                {selectedPkg
                  ? formatIDR(selectedPkg.price)
                  : `${formatIDR(submittedData.estimate.minPrice)} – ${formatIDR(submittedData.estimate.maxPrice)}`}
              </span>
            </div>
          </div>

          {submittedData.lead.payment_preference !== 'lunas' && (
            <div className="mt-4 rounded-xl border border-brand-200 bg-[#FAF7F2] p-4 text-left text-xs text-slate-700">
              <p className="flex items-center gap-1.5 font-extrabold text-[#1F1610]">
                <CalendarClock className="h-4 w-4 text-brand-700" /> Perkiraan Jadwal Pembayaran Bertahap (DP):
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li><strong>Tahap 1 (DP 40%):</strong> Dibayar sesuai jadwal setelah nilai final pesanan disepakati dan disetujui.</li>
                <li><strong>Tahap 2 (Termin 40%):</strong> Dibayar setelah tahap pengerjaan fitur inti selesai &amp; Anda setujui.</li>
                <li><strong>Tahap 3 (Pelunasan 20%):</strong> Dibayar saat tahap review akhir sebelum Go-Live &amp; serah terima penuh.</li>
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <Link to="/profil" className="btn-primary w-full py-3">
              Pantau Status Pesanan di Profil Saya <ArrowRight className="h-4 w-4" />
            </Link>

            <Link to="/" className="text-xs font-semibold text-slate-500 hover:text-slate-800 mt-1">
              Kembali ke Beranda
            </Link>
          </div>
        </motion.div>
      </section>
    );
  }

  return (
    <>
      <DocumentHead
        title={selectedPkg ? `Pesan ${selectedPkg.name}` : 'Form Pemesanan & Biodata Usaha'}
        description="Isi biodata perusahaan/usaha dan kebutuhan website atau aplikasi Anda. Gratis konsultasi & estimasi harga sebelum melakukan pembayaran."
      />

      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF7F2] py-12">
        <EditorialWaveBackdrop opacity={0.5} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link to="/paket-harga" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Paket &amp; Harga
          </Link>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1F1610] sm:text-4xl">
            {selectedPkg ? `Form Pemesanan: ${selectedPkg.name}` : 'Form Pemesanan Website & Aplikasi'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Isi biodata usaha/PT dan kebutuhan Anda terlebih dahulu. <strong className="text-brand-800">Tidak langsung bayar</strong> — setelah data terkirim, Anda dapat memantau status pesanan, proyek, dan tagihan di halaman <strong className="text-[#1F1610]">Profil Anda</strong>.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {user && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_PREMIUM }}
            className="mb-6 flex flex-col justify-between gap-2 rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3.5 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-3 text-xs text-brand-950">
              <UserCheck className="h-5 w-5 shrink-0 text-brand-700" />
              <span>
                Memesan sebagai <strong>{user.name}</strong> ({user.email}) — status pesanan dan progres proyek akan tampil di <strong>Profil Anda</strong>.
              </span>
            </div>
            <Link to="/profil" className="shrink-0 text-xs font-bold text-brand-700 hover:underline">
              Lihat Profil Saya →
            </Link>
          </motion.div>
        )}

        <div className="grid items-start gap-8 lg:grid-cols-12">
          <form onSubmit={handleSubmitOrder} className="card space-y-6 p-6 sm:p-8 lg:col-span-8">
            {/* Step 1: Biodata Pemesan & PT / Usaha */}
            <div>
              <div className="flex items-center gap-2 text-brand-700">
                <Building2 className="h-5 w-5" />
                <h2 className="text-base font-extrabold text-slate-900">1. Biodata Pemesan &amp; Nama PT / Usaha</h2>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Nama Lengkap PIC / Pemilik *</label>
                  <input required className="input-field" placeholder="Nama lengkap Anda" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                </div>
                <div>
                  <label className="label-field">Nama Usaha (Opsional)</label>
                  <input className="input-field" placeholder="Contoh: Kopi Nusantara" value={form.company_name} onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))} />
                </div>
                <div>
                  <label className="label-field">Nomor WhatsApp Aktif *</label>
                  <input required className="input-field" placeholder="0812xxxx / 62812xxxx" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
                </div>
                <div>
                  <label className="label-field">Email Aktif *</label>
                  <input required type="email" className="input-field" placeholder="nama@perusahaan.id" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
                </div>
                <div>
                  <label className="label-field">Skala / Jenis Usaha *</label>
                  <select className="input-field" value={form.persona} onChange={(e) => setForm((f) => ({ ...f, persona: e.target.value }))}>
                    <option value="umkm">UMKM / Toko / Jasa Lokal</option>
                    <option value="startup">Startup / Produk Digital</option>
                    <option value="enterprise">Perusahaan (PT/CV) / Instansi</option>
                  </select>
                </div>
                <details className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-700">Tambah informasi usaha (opsional)</summary>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label-field">Bidang Usaha</label>
                      <input className="input-field" placeholder="Contoh: Kuliner atau Klinik" value={form.business_field} onChange={(e) => setForm((f) => ({ ...f, business_field: e.target.value }))} />
                    </div>
                    <div>
                      <label className="label-field">Kota / Lokasi Usaha</label>
                      <input className="input-field" placeholder="Contoh: Bandung" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label-field">Domain yang Diinginkan</label>
                      <input className="input-field" placeholder="Contoh: usahasaya.co.id" value={form.desired_domain} onChange={(e) => setForm((f) => ({ ...f, desired_domain: e.target.value }))} />
                    </div>
                  </div>
                </details>
              </div>
            </div>

            {/* Step 2: Detail Layanan & Kebutuhan */}
            <div className="border-t border-slate-100 pt-6">
              <h2 className="text-base font-extrabold text-slate-900">2. Detail Kebutuhan Website / Aplikasi</h2>

              {!selectedPkg && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Kategori Layanan *</label>
                    <select className="input-field" value={form.service_category} onChange={(e) => handleCategoryChange(e.target.value)}>
                      <option value="website">Website (Landing Page / Company Profile / Toko Online)</option>
                      <option value="mobile">Aplikasi Mobile (Android / iOS)</option>
                      <option value="custom_system">Sistem Custom (ERP / Sekolah / Internal)</option>
                      <option value="uiux">Desain UI/UX &amp; Prototipe</option>
                      <option value="maintenance">Pemeliharaan &amp; Hosting</option>
                    </select>
                  </div>
                  <div>
                    <label className="label-field">Tipe Spesifik</label>
                    <select className="input-field" value={form.sub_type} onChange={(e) => setForm((f) => ({ ...f, sub_type: e.target.value }))}>
                      {(SUBTYPES[form.service_category] || SUBTYPES.website).map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="mt-4 space-y-4">
                <div>
                  <label className="label-field">Judul Singkat Proyek *</label>
                  <input
                    required
                    className="input-field"
                    placeholder="Contoh: Website Company Profile PT Maju Bersama"
                    value={form.project_title}
                    onChange={(e) => setForm((f) => ({ ...f, project_title: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label-field">Ceritakan Kebutuhan / Referensi Anda *</label>
                  <textarea
                    required
                    rows={4}
                    className="input-field"
                    placeholder="Jelaskan profil usaha singkat, halaman/fitur yang diinginkan, referensi website yang Anda sukai, atau target waktu tayang..."
                    value={form.requirements}
                    onChange={(e) => setForm((f) => ({ ...f, requirements: e.target.value }))}
                  />
                </div>

                {!selectedPkg && (
                  <details className="rounded-xl border border-slate-200 p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-slate-700">Pilih fitur tambahan (opsional)</summary>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {featureOptions.map((feat) => {
                        const checked = form.features_selected.includes(feat.key);
                        return (
                          <label
                            key={feat.key}
                            className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-xs ${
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
                              <p className="tabular-nums text-[11px] text-slate-500">+{formatIDR(feat.min)}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </details>
                )}

                <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-700">Informasi tambahan (opsional)</summary>
                  <div className="mt-4 space-y-4">
                    <div>
                      <label className="label-field">Target Waktu Selesai</label>
                      <input className="input-field" placeholder="Contoh: bulan depan" value={form.target_deadline} onChange={(e) => setForm((f) => ({ ...f, target_deadline: e.target.value }))} />
                    </div>
                    <div>
                      <label className="label-field">Kode Referral</label>
                      <input className="input-field" placeholder="Jika ada" value={form.referral_code_used} onChange={(e) => setForm((f) => ({ ...f, referral_code_used: e.target.value }))} />
                    </div>
                    <div>
                      <label className="label-field">Lampiran Logo / Dokumen (maks. 15 MB)</label>
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-xs text-slate-600 hover:bg-slate-100">
                        <Upload className="h-4 w-4 text-brand-700" />
                        <span className="truncate">{file ? file.name : 'Pilih file PDF, gambar, DOCX, atau ZIP...'}</span>
                        <input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                      </label>
                    </div>
                  </div>
                </details>

                {/* Pilihan Skema Pembayaran (DP Dulu vs Langsung Lunas 100%) */}
                <div className="border-t border-slate-100 pt-5">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-brand-700" />
                    <h3 className="text-sm font-extrabold text-slate-900">3. Pilihan Cara Pembayaran</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Pilih skema pembayaran yang Anda inginkan. Nilai akhir dan jadwal pembayaran dikonfirmasi sebelum pesanan disetujui; penawaran resmi tidak wajib.
                  </p>

                  {(() => {
                    const basePrice = selectedPkg ? Number(selectedPkg.price) : Number(estimate?.minPrice || 0);
                    const estDp = Math.round(basePrice * 0.4);
                    const estTermin = Math.round(basePrice * 0.4);
                    const estPelunasan = Math.max(0, basePrice - estDp - estTermin);
                    return (
                      <>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, payment_preference: 'dp' }))}
                            className={`rounded-2xl border p-4 text-left transition ${
                              form.payment_preference === 'dp'
                                ? 'border-brand-700 bg-[#FAF7F2] ring-2 ring-brand-200'
                                : 'border-slate-200 bg-white hover:border-brand-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-[#1F1610]">Bayar DP Dulu (Bertahap)</span>
                              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-800">
                                DP 40%
                              </span>
                            </div>
                            {basePrice > 0 && (
                              <p className="mt-1.5 tabular-nums text-base font-extrabold text-brand-700">
                                Mulai {formatIDR(estDp)}
                              </p>
                            )}
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                              Pengerjaan dimulai saat pesanan disetujui. DP dan sisa pembayaran mengikuti jadwal yang disepakati.
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, payment_preference: 'lunas' }))}
                            className={`rounded-2xl border p-4 text-left transition ${
                              form.payment_preference === 'lunas'
                                ? 'border-emerald-700 bg-emerald-50/70 ring-2 ring-emerald-200'
                                : 'border-slate-200 bg-white hover:border-emerald-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-[#1F1610]">Bayar Langsung Lunas</span>
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                100% Sekaligus
                              </span>
                            </div>
                            {basePrice > 0 && (
                              <p className="mt-1.5 tabular-nums text-base font-extrabold text-emerald-700">
                                {formatIDR(basePrice)}
                              </p>
                            )}
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                              Praktis cukup 1x bayar penuh lewat Midtrans — tidak perlu memikirkan tagihan termin atau pelunasan lagi.
                            </p>
                          </button>
                        </div>

                        {form.payment_preference === 'dp' && (
                          <div className="mt-3 rounded-xl border border-brand-200 bg-[#FAF7F2] p-4 text-xs text-slate-700">
                            <p className="flex items-center gap-1.5 font-extrabold text-[#1F1610]">
                              <CalendarClock className="h-4 w-4 text-brand-700" />
                              Kalau Pilih DP, Kapan Harus Bayar Selanjutnya?
                            </p>
                            <ol className="mt-2 space-y-1.5 pl-4 list-decimal">
                              <li>
                                <strong>Tahap 1 — DP 40% {basePrice > 0 ? `(${formatIDR(estDp)})` : ''}:</strong> Dibayar sesuai jadwal setelah nilai final pesanan disepakati dan disetujui.
                              </li>
                              <li>
                                <strong>Tahap 2 — Termin 40% {basePrice > 0 ? `(${formatIDR(estTermin)})` : ''}:</strong> Dibayar setelah fitur inti / desain &amp; pengembangan utama selesai dan Anda setujui.
                              </li>
                              <li>
                                <strong>Tahap 3 — Pelunasan 20% {basePrice > 0 ? `(${formatIDR(estPelunasan)})` : ''}:</strong> Dibayar pada tahap review akhir sebelum Go-Live dan serah terima penuh.
                              </li>
                            </ol>
                            <p className="mt-2 text-[11px] text-slate-500">
                              Nilai di atas masih perkiraan. Jadwal dan nilai tagihan final akan dikonfirmasi tim dan muncul di Portal Klien.
                            </p>
                          </div>
                        )}
                      </>
                    );
                  })()}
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
                  Saya menyetujui penyimpanan data perusahaan &amp; kontak untuk memproses pesanan sesuai{' '}
                  <Link to="/legal/privasi" className="font-semibold text-brand-700 underline">Kebijakan Privasi (UU PDP No. 27/2022)</Link>.
                </span>
              </label>

              {error && <p className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">{error}</p>}

              <button type="submit" disabled={submitting} className="btn-primary mt-6 w-full py-3.5 text-base">
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
                Kirim Biodata &amp; Ajukan Pesanan
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">
                Gratis pengajuan — nilai final disepakati sebelum pesanan disetujui. Penawaran resmi bersifat opsional.
              </p>
            </div>
          </form>

          {/* Right Summary Card */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
            {selectedPkg ? (
              <div className="card overflow-hidden border-brand-200 shadow-md">
                <div className="bg-brand-700 px-5 py-4 text-white">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-100">Paket Dipilih</p>
                  <h3 className="mt-0.5 text-lg font-extrabold">{selectedPkg.name}</h3>
                </div>
                <div className="p-5 space-y-4">
                  <div>
                    <p className="text-xs text-slate-500">{selectedPkg.price_prefix || 'Harga paket'}</p>
                    <p className="tabular-nums text-2xl font-extrabold text-slate-900">{formatIDR(selectedPkg.price)}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Estimasi pengerjaan: {selectedPkg.estimated_duration_label}</p>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-700 border-t border-slate-100 pt-4">
                    {(selectedPkg.features || []).map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="card overflow-hidden border-brand-200 shadow-md">
                <div className="bg-brand-700 px-5 py-4 text-white">
                  <div className="flex items-center gap-2">
                    <Calculator className="h-5 w-5" />
                    <h3 className="text-sm font-bold">Estimasi Harga Otomatis</h3>
                  </div>
                  <p className="mt-1 text-xs text-brand-100">Dihitung langsung dari kebutuhan Anda</p>
                </div>
                <div className="p-5">
                  {estimate && (
                    <>
                      <p className="tabular-nums text-2xl font-extrabold text-slate-900">{formatIDR(estimate.minPrice)}</p>
                      <p className="tabular-nums text-sm font-bold text-slate-500">s/d {formatIDR(estimate.maxPrice)}</p>
                      <p className="mt-2 text-xs text-slate-600">Perkiraan durasi: ~{estimate.estimatedDays} hari kerja</p>
                      <p className="mt-3 text-[11px] text-slate-500">{estimate.note}</p>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="card p-5 text-xs text-slate-600 space-y-2.5">
              <p className="flex items-center gap-2 font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Alur Pemesanan Aman:
              </p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>Anda isi biodata usaha/PT &amp; kebutuhan di halaman ini.</li>
                <li>Tim mengonfirmasi lingkup kerja dan nilai final; penawaran resmi dapat dibuat jika diperlukan.</li>
                <li>Pembayaran Midtrans &amp; pantau progres semua ada di halaman <strong>Profil Anda</strong>.</li>
              </ol>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
