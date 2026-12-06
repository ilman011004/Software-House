import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, ArrowRight, ShieldCheck, HelpCircle, Lock } from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR, CATEGORY_LABELS } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';
import { EASE_PREMIUM } from '../../components/motion/MotionPrimitives';

const FAQS = [
  {
    q: 'Apakah saya harus langsung membayar saat memilih paket?',
    a: 'Tidak. Isi biodata usaha dan kebutuhan terlebih dahulu. Setelah pesanan disetujui, proyek mulai dikerjakan dan tagihan diterbitkan sesuai skema pembayaran yang dipilih. Penawaran resmi dapat dibuat jika diperlukan, tetapi tidak wajib.',
  },
  {
    q: 'Bagaimana metode & tahapan pembayarannya?',
    a: 'Pembayaran diproses aman melalui Midtrans (QRIS, Virtual Account bank, E-Wallet, atau Kartu). Untuk paket kecil bisa dibayar lunas sekaligus, sedangkan proyek besar bisa bertahap (DP – Termin – Pelunasan).',
  },
  {
    q: 'Bagaimana saya memantau progres pengerjaan & meminta revisi?',
    a: 'Seluruh progres tahap demi tahap, kontrak PDF, file hasil, tagihan, hingga pesan revisi bisa Anda pantau langsung di halaman Profil akun Anda.',
  },
  {
    q: 'Apakah tersedia garansi setelah website selesai?',
    a: 'Ya. Setiap proyek dilengkapi garansi perbaikan bug selama 30 hari kalender pasca serah terima, serta opsi layanan pemeliharaan & hosting bulanan bila dibutuhkan.',
  },
];

export function PricingPage() {
  const { user } = useAuth();
  const [packages, setPackages] = useState([]);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api.get('/api/content/packages').then((d) => setPackages(d.packages || []));
  }, []);

  const filtered = filter === 'all' ? packages : packages.filter((p) => p.category === filter);

  return (
    <>
      <DocumentHead
        title="Paket & Harga Pembuatan Website dan Aplikasi"
        description="Daftar paket harga transparan dalam Rupiah untuk pembuatan website, toko online, aplikasi mobile, sistem custom, desain UI/UX, dan pemeliharaan."
      />

      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF7F2] py-16">
        <EditorialWaveBackdrop opacity={0.55} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">
            Transparansi Harga dalam Rupiah
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-5xl">
            Pilih Paket &amp; <span className="text-brand-700">Pesan Website Anda</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Isi kebutuhan usaha Anda. Setelah pesanan disetujui, proyek mulai dikerjakan dan tagihan dibayar melalui Midtrans sesuai jadwal.
          </p>

          <div className="mt-8 inline-flex flex-wrap gap-1 rounded-full border border-slate-200 bg-white p-1.5 shadow-sm">
            {[
              { id: 'all', label: 'Semua Layanan' },
              { id: 'website', label: 'Website' },
              { id: 'mobile', label: 'Aplikasi Mobile' },
              { id: 'custom_system', label: 'Sistem Custom' },
              { id: 'uiux', label: 'Desain UI/UX' },
              { id: 'maintenance', label: 'Pemeliharaan' },
            ].map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`relative rounded-full px-4 py-2 text-xs font-bold transition ${
                    active ? 'text-white' : 'text-slate-600 hover:text-brand-700'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="pricingCategoryPill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-brand-700 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={filter}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: EASE_PREMIUM }}
            className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {filtered.map((pkg, idx) => {
              const isPopular = Boolean(pkg.is_featured);
              return (
                <motion.div
                  key={pkg.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.06, ease: EASE_PREMIUM }}
                  whileHover={{ y: -6, transition: { type: 'spring', stiffness: 320, damping: 22 } }}
                  className={`card flex flex-col justify-between p-6 hover:border-brand-300 hover:shadow-xl hover:shadow-brand-700/10 ${
                    isPopular ? 'border-brand-500 ring-2 ring-brand-100' : ''
                  }`}
                >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      {CATEGORY_LABELS[pkg.category] || pkg.category}
                    </span>
                    {isPopular ? (
                      <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                        Paling Diminati
                      </span>
                    ) : pkg.mechanism === 'monthly' ? (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                        Layanan Bulanan
                      </span>
                    ) : null}
                  </div>

                  <h2 className="mt-4 text-xl font-extrabold text-slate-900">{pkg.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">Estimasi pengerjaan: {pkg.estimated_duration_label}</p>

                  <div className="mt-4 border-y border-slate-100 py-4">
                    {pkg.price_prefix && <p className="text-xs font-medium text-slate-500">{pkg.price_prefix}</p>}
                    <p className="tabular-nums text-3xl font-extrabold text-slate-900">
                      {formatIDR(pkg.price)}
                      {pkg.billing_cycle === 'bulanan' && (
                        <span className="text-sm font-medium text-slate-500"> /bulan</span>
                      )}
                    </p>
                  </div>

                  <p className="mt-4 text-sm text-slate-600">{pkg.summary}</p>
                  {pkg.ideal_for && (
                    <p className="mt-2 text-xs font-semibold text-slate-500">Cocok untuk: {pkg.ideal_for}</p>
                  )}

                  <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                    {(pkg.features || []).map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4">
                  <Link
                    to={`/pesan/${pkg.slug}`}
                    className={
                      isPopular
                        ? 'btn-primary w-full'
                        : 'btn-secondary w-full border-brand-300 text-brand-800 hover:bg-brand-50'
                    }
                  >
                    {!user && <Lock className="h-3.5 w-3.5" />}
                    {user ? 'Pesan Paket Ini' : 'Masuk & Pilih Paket Ini'}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <p className="mt-2 text-center text-[11px] text-slate-500">
                    {user
                      ? 'Isi biodata usaha dulu • Belum langsung bayar'
                      : 'Wajib masuk / daftar akun terlebih dahulu'}
                  </p>
                </div>
              </motion.div>
              );
            })}
          </motion.div>
        </AnimatePresence>

        {/* Skema Pembayaran + FAQ */}
        <div className="mt-16 grid gap-8 lg:grid-cols-12">
          <div className="card p-6 sm:p-8 lg:col-span-5">
            <div className="flex items-center gap-2 text-brand-700">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="text-lg font-extrabold text-slate-900">Skema Pembayaran Fleksibel</h3>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Pembayaran dilakukan melalui Midtrans setelah pesanan disetujui. Penawaran resmi bersifat opsional; rincian tagihan dan jadwal pembayaran tersedia di Portal Klien.
            </p>
            <div className="mt-5 space-y-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="font-bold text-slate-900">Paket Website Cepat (Landing Page / Company Profile)</p>
                <p className="mt-1 text-slate-600">Pilih pembayaran penuh atau bertahap. Nilai tagihan dan tenggatnya tercantum di Portal Klien.</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="font-bold text-slate-900">Proyek Custom (Toko Online / Aplikasi Mobile / ERP)</p>
                <p className="mt-1 text-slate-600">Pembayaran dapat dilakukan bertahap mengikuti progres proyek. Tagihan lanjutan diterbitkan sesuai tahap dan persetujuan yang tercatat di Portal Klien.</p>
              </div>
            </div>
            <p className="mt-4 text-[11px] text-slate-500">
              * Harga belum termasuk PPN bila berlaku. Nilai final dan jadwal pembayaran tercantum pada rincian pesanan dan tagihan.
            </p>
          </div>

          <div className="card p-6 sm:p-8 lg:col-span-7">
            <div className="flex items-center gap-2 text-brand-700">
              <HelpCircle className="h-5 w-5" />
              <h3 className="text-lg font-extrabold text-slate-900">Pertanyaan yang Sering Diajukan (FAQ)</h3>
            </div>
            <div className="mt-5 divide-y divide-slate-100">
              {FAQS.map((item) => (
                <div key={item.q} className="py-4 first:pt-0 last:pb-0">
                  <h4 className="text-sm font-bold text-slate-900">{item.q}</h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
