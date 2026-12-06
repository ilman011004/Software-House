import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2,
  Calculator,
  CheckCircle2,
  Upload,
  ShieldCheck,
  ArrowLeft,
  Loader2,
  CalendarClock,
  Wallet,
  MessageCircle,
  Copy,
  Check,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';
import { useSite } from '../../context/SiteContext';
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

function buildOrderWhatsAppMessage({ brandName, lead, selectedPkg, estimate }) {
  const priceText = selectedPkg
    ? formatIDR(selectedPkg.price)
    : estimate?.minPrice
      ? `${formatIDR(estimate.minPrice)} – ${formatIDR(estimate.maxPrice)}`
      : '-';
  const paymentLabel = lead.payment_preference === 'lunas' ? 'Bayar Langsung Lunas (100%)' : 'Bayar DP Dulu (Bertahap)';
  const lines = [
    `Halo *${brandName}*, saya baru mengajukan pesanan lewat website:`,
    '',
    `*Kode Pesanan:* ${lead.lead_code}`,
    `*Nama:* ${lead.name}`,
    lead.company_name ? `*Usaha / PT:* ${lead.company_name}` : null,
    `*WhatsApp:* ${lead.phone}`,
    lead.email ? `*Email:* ${lead.email}` : null,
    `*Pesanan:* ${lead.project_title}`,
    `*Estimasi Harga:* ${priceText}`,
    `*Pilihan Bayar:* ${paymentLabel}`,
    lead.desired_domain ? `*Domain:* ${lead.desired_domain}` : null,
    lead.target_deadline ? `*Target Waktu:* ${lead.target_deadline}` : null,
    '',
    `*Detail Kebutuhan:*`,
    lead.requirements,
    '',
    'Mohon info langkah selanjutnya ya, terima kasih!',
  ].filter((line) => line !== null);

  return lines.join('\n');
}

/**
 * Halaman Pemesanan Cepat Tanpa Login:
 * Pengunjung isi kebutuhan singkat + pilih DP/Lunas -> data tercatat di Dasbor Admin -> otomatis lanjut ke WhatsApp!
 */
export function OrderPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { settings } = useSite();
  const toast = useToast();

  const initialCat = searchParams.get('kategori') || 'website';

  const [selectedPkg, setSelectedPkg] = useState(null);
  const [featureOptions, setFeatureOptions] = useState([]);
  const [estimate, setEstimate] = useState(null);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company_name: '',
    business_field: '',
    city: '',
    desired_domain: '',
    persona: 'umkm',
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
    pdp_consent: true,
  });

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
      setError('Mohon centang persetujuan privasi data terlebih dahulu.');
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
      const waText = buildOrderWhatsAppMessage({
        brandName: settings.brand_name,
        lead: res.lead,
        selectedPkg,
        estimate: res.estimate,
      });
      const digits = String(settings.whatsapp_number || '6285349994825').replace(/[^0-9]/g, '').replace(/^0/, '62');
      const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(waText)}`;

      setSubmittedData({ ...res, waText, waUrl });
      toast.success('Pesanan tercatat! Membuka WhatsApp untuk lanjut diskusi...');

      // Langsung arahkan ke WhatsApp agar user tidak perlu bolak-balik web
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Layar Konfirmasi + Tombol Utama Lanjut WhatsApp
  if (submittedData) {
    const copySummary = () => {
      navigator.clipboard?.writeText(submittedData.waText);
      setCopiedSummary(true);
      toast.success('Ringkasan pesanan disalin!');
      setTimeout(() => setCopiedSummary(false), 1800);
    };

    return (
      <section className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_PREMIUM }}
          className="card p-6 sm:p-8 text-center"
        >
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
          <p className="mt-3 font-mono text-xs font-bold text-brand-700">
            KODE PESANAN: {submittedData.lead.lead_code}
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-[#1F1610]">
            Pesanan Anda Sudah Tercatat!
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Terima kasih, <strong>{submittedData.lead.name}</strong>. Detail kebutuhan Anda sudah masuk ke sistem kami — silakan lanjutkan diskusi, kesepakatan harga, dan pembaruan progres langsung lewat <strong>WhatsApp</strong> tanpa perlu bolak-balik website.
          </p>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-[#FAF7F2] p-5 text-left text-xs space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Pesanan</span>
              <span className="font-bold text-[#1F1610] text-right">{submittedData.lead.project_title}</span>
            </div>
            {submittedData.lead.company_name && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Usaha / PT</span>
                <span className="font-bold text-[#1F1610]">{submittedData.lead.company_name}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Pilihan Pembayaran</span>
              <span className="font-bold text-[#1F1610]">
                {submittedData.lead.payment_preference === 'lunas'
                  ? 'Bayar Langsung Lunas (100%)'
                  : 'Bayar DP Dulu (Bertahap)'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Estimasi Harga</span>
              <span className="tabular-nums font-extrabold text-brand-700">
                {selectedPkg
                  ? formatIDR(selectedPkg.price)
                  : `${formatIDR(submittedData.estimate.minPrice)} – ${formatIDR(submittedData.estimate.maxPrice)}`}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <a
              href={submittedData.waUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-5 w-5" />
              Lanjut Chat WhatsApp Sekarang
            </a>

            <button
              type="button"
              onClick={copySummary}
              className="btn-secondary w-full py-2.5 text-xs"
            >
              {copiedSummary ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copiedSummary ? 'Ringkasan Tersalin!' : 'Salin Ringkasan Pesanan'}
            </button>

            <Link to="/" className="mt-1 text-xs font-semibold text-slate-500 hover:text-slate-800">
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
        title={selectedPkg ? `Pesan ${selectedPkg.name}` : 'Pesan Website & Aplikasi'}
        description="Isi kebutuhan singkat website atau aplikasi Anda tanpa perlu login, lalu langsung lanjut diskusi bersama tim kami via WhatsApp."
      />

      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF7F2] py-12">
        <EditorialWaveBackdrop opacity={0.5} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link to="/paket-harga" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Paket &amp; Harga
          </Link>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1F1610] sm:text-4xl">
            {selectedPkg ? `Pesan ${selectedPkg.name}` : 'Pesan Website & Aplikasi'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            <strong>Tanpa perlu daftar akun.</strong> Cukup isi kebutuhan singkat di bawah, lalu Anda langsung tersambung ke <strong>WhatsApp</strong> tim kami untuk diskusi, kesepakatan, dan update pengerjaan.
          </p>

          {/* Indikator 2 Langkah Super Ringkas */}
          <div className="mt-6 grid max-w-xl grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-brand-700 bg-brand-700 px-3.5 py-2.5 font-bold text-white shadow-sm">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-brand-700">
                1
              </span>
              <span>Isi Kebutuhan Singkat</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-white/90 px-3.5 py-2.5 font-bold text-emerald-800">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-extrabold text-emerald-800">
                2
              </span>
              <span>Lanjut Diskusi &amp; Proses di WA</span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          <form onSubmit={handleSubmitOrder} className="card space-y-6 p-6 sm:p-8 lg:col-span-8">
            {/* Step 1: Data Singkat */}
            <div>
              <div className="flex items-center gap-2 text-brand-700">
                <Building2 className="h-5 w-5" />
                <h2 className="text-base font-extrabold text-slate-900">1. Data Kontak Anda</h2>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Nama Lengkap *</label>
                  <input
                    required
                    className="input-field"
                    placeholder="Nama Anda"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label-field">Nomor WhatsApp Aktif *</label>
                  <input
                    required
                    className="input-field"
                    placeholder="0812xxxx"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label-field">Nama Usaha / Perusahaan (Opsional)</label>
                  <input
                    className="input-field"
                    placeholder="Contoh: Kopi Nusantara"
                    value={form.company_name}
                    onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label-field">Email (Opsional — untuk dokumen PDF)</label>
                  <input
                    type="email"
                    className="input-field"
                    placeholder="nama@perusahaan.id"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Kebutuhan & Cara Bayar */}
            <div className="border-t border-slate-100 pt-6">
              <h2 className="text-base font-extrabold text-slate-900">2. Detail Kebutuhan &amp; Pembayaran</h2>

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
                    placeholder="Jelaskan singkat tentang usaha Anda, fitur yang diinginkan, atau contoh website referensi..."
                    value={form.requirements}
                    onChange={(e) => setForm((f) => ({ ...f, requirements: e.target.value }))}
                  />
                </div>

                {/* Pilihan Skema Pembayaran (DP Dulu vs Langsung Lunas 100%) */}
                <div className="pt-2">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-brand-700" />
                    <h3 className="text-sm font-extrabold text-slate-900">Pilihan Cara Pembayaran</h3>
                  </div>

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
                              Bayar bertahap sesuai progres — rincian jadwalnya dibahas langsung di WhatsApp.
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
                              Praktis 1x bayar penuh tanpa tagihan termin atau pelunasan lanjutan.
                            </p>
                          </button>
                        </div>

                        {form.payment_preference === 'dp' && (
                          <div className="mt-3 rounded-xl border border-brand-200 bg-[#FAF7F2] p-4 text-xs text-slate-700">
                            <p className="flex items-center gap-1.5 font-extrabold text-[#1F1610]">
                              <CalendarClock className="h-4 w-4 text-brand-700" />
                              Tahapan Pembayaran DP:
                            </p>
                            <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                              <li><strong>DP 40% {basePrice > 0 ? `(${formatIDR(estDp)})` : ''}:</strong> Di awal kesepakatan.</li>
                              <li><strong>Termin 40% {basePrice > 0 ? `(${formatIDR(estTermin)})` : ''}:</strong> Setelah fitur inti selesai dicek.</li>
                              <li><strong>Pelunasan 20% {basePrice > 0 ? `(${formatIDR(estPelunasan)})` : ''}:</strong> Menjelang Go-Live &amp; serah terima.</li>
                            </ol>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>

                <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <summary className="cursor-pointer text-xs font-bold text-slate-700">
                    Tambah info opsional (domain, target waktu, fitur tambahan, lampiran)
                  </summary>
                  <div className="mt-4 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Domain yang Diinginkan</label>
                        <input className="input-field" placeholder="Contoh: usahasaya.co.id" value={form.desired_domain} onChange={(e) => setForm((f) => ({ ...f, desired_domain: e.target.value }))} />
                      </div>
                      <div>
                        <label className="label-field">Target Waktu Selesai</label>
                        <input className="input-field" placeholder="Contoh: 2 minggu / bulan depan" value={form.target_deadline} onChange={(e) => setForm((f) => ({ ...f, target_deadline: e.target.value }))} />
                      </div>
                    </div>

                    {!selectedPkg && featureOptions.length > 0 && (
                      <div>
                        <p className="label-field">Fitur Tambahan</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {featureOptions.map((feat) => {
                            const checked = form.features_selected.includes(feat.key);
                            return (
                              <label
                                key={feat.key}
                                className={`flex cursor-pointer items-start gap-2 rounded-xl border bg-white p-2.5 text-xs ${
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
                      </div>
                    )}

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
              </div>

              <label className="mt-5 flex items-start gap-2.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={form.pdp_consent}
                  onChange={(e) => setForm((f) => ({ ...f, pdp_consent: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700"
                />
                <span>
                  Saya menyetujui penyimpanan data kontak untuk keperluan pesanan sesuai{' '}
                  <Link to="/legal/privasi" className="font-semibold text-brand-700 underline">Kebijakan Privasi</Link>.
                </span>
              </label>

              {error && <p className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-6 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <MessageCircle className="h-5 w-5" />}
                Kirim Pesanan &amp; Lanjut ke WhatsApp
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">
                Gratis konsultasi — tidak langsung bayar. Diskusi dan update progres langsung lewat WhatsApp!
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
                    <h3 className="text-sm font-bold">Estimasi Harga Awal</h3>
                  </div>
                  <p className="mt-1 text-xs text-brand-100">Otomatis menyesuaikan kebutuhan Anda</p>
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
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Praktis Tanpa Ribet:
              </p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>Isi form singkat ini (tanpa login).</li>
                <li>Otomatis terhubung ke <strong>WhatsApp</strong> tim kami dengan detail pesanan Anda.</li>
                <li>Diskusi, kontrak PDF, dan update progres dikirim langsung lewat WhatsApp.</li>
              </ol>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
