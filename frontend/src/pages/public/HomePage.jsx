import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'framer-motion';
import {
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  MessageCircle,
  Clock,
  Globe,
  Smartphone,
  Layers,
  Palette,
  Shield,
  ArrowUpRight,
  Lock,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR, CATEGORY_LABELS } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';
import { HeroSculptedVisual } from '../../components/motion/HeroSculptedVisual';
import { TechStackCloud3D } from '../../components/motion/TechStackCloud3D';
import { ClientLogoWall } from '../../components/ui/ClientLogoWall';
import { Reveal, EASE_PREMIUM } from '../../components/motion/MotionPrimitives';

const SERVICE_ICONS = {
  globe: Globe,
  smartphone: Smartphone,
  layers: Layers,
  palette: Palette,
  shield: Shield,
};

const ORDER_STEPS = [
  {
    num: '01',
    title: 'Pilih Paket & Masuk Akun',
    desc: 'Jelajahi paket harga transparan kami, lalu masuk atau daftar akun gratis untuk memulai pemesanan.',
  },
  {
    num: '02',
    title: 'Isi Biodata & Kebutuhan',
    desc: 'Lengkapi data perusahaan/usaha dan spesifikasi web yang diinginkan. Gratis, tanpa bayar di muka.',
  },
  {
    num: '03',
    title: 'Diskusi & Penawaran Resmi',
    desc: 'Tim kami hubungi lewat WhatsApp, lalu kirim rincian lingkup kerja, jadwal, dan harga final di akun Anda.',
  },
  {
    num: '04',
    title: 'Bayar & Pantau Progres',
    desc: 'Setujui penawaran, selesaikan pembayaran, lalu pantau tahapan kerja hingga serah terima & garansi 30 hari.',
  },
];

/**
 * Sticky Stage #1: Kiri tetap diam di tempat (sticky), kanan mengalir mulus menampilkan layanan
 */
function StickyServicesSection({ services }) {
  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 75%', 'end 65%'],
  });
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 140, damping: 24 });

  return (
    <section ref={sectionRef} className="border-t border-slate-200/70 bg-white py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Kolom Kiri: Tetap diam di tempat saat scroll (Sticky) */}
          <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
            <Reveal>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Layanan Kami</p>
              <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-[#1F1610] sm:text-4xl">
                Satu Studio, dari Desain hingga Sistem Siap Pakai.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                Kami mendampingi UMKM, startup, hingga perusahaan membangun website, aplikasi mobile, dan sistem internal yang stabil, cepat, dan mudah dikembangkan jangka panjang.
              </p>

              {/* Indikator progres vertikal halus yang mengikuti scroll */}
              <div className="mt-8 hidden items-center gap-4 lg:flex">
                <div className="h-24 w-[2px] overflow-hidden rounded-full bg-brand-100">
                  <motion.div
                    style={{ scaleY: smoothProgress, originY: 0 }}
                    className="h-full w-full bg-brand-700"
                  />
                </div>
                <div className="space-y-1 text-xs text-slate-500">
                  <p className="font-semibold text-[#1F1610]">Pengerjaan Tim Internal</p>
                  <p>100% source code milik Anda • Garansi bug 30 hari</p>
                </div>
              </div>

              <div className="mt-8">
                <Link to="/layanan" className="btn-secondary px-6 py-3">
                  Pelajari Semua Layanan
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>
          </div>

          {/* Kolom Kanan: Kartu layanan mengalir elegan saat di-scroll */}
          <div className="space-y-5 lg:col-span-7">
            {services.map((svc, idx) => {
              const Icon = SERVICE_ICONS[svc.icon] || Globe;
              return (
                <motion.article
                  key={svc.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, delay: Math.min(idx * 0.05, 0.2), ease: EASE_PREMIUM }}
                  whileHover={{ y: -3 }}
                  className="group rounded-3xl border border-slate-200/80 bg-[#FDFBF8] p-6 transition hover:border-brand-300 hover:bg-white hover:shadow-lg hover:shadow-brand-950/5 sm:p-7"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-700 group-hover:text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="font-mono text-[11px] font-semibold text-slate-400">0{idx + 1}</span>
                        <h3 className="text-lg font-extrabold text-[#1F1610]">{svc.title}</h3>
                      </div>
                    </div>
                    <span className="rounded-full border border-brand-100 bg-white px-3.5 py-1.5 text-xs font-bold text-brand-800 tabular-nums">
                      Mulai {formatIDR(svc.starting_price)}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-600">{svc.description}</p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {(svc.deliverables || []).slice(0, 3).map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3 py-1 text-xs text-slate-600"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" />
                        {d}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-200/60 pt-4 text-xs">
                    <span className="text-slate-500">Estimasi {svc.estimated_duration}</span>
                    <Link
                      to={`/pesan?kategori=${svc.category}`}
                      className="inline-flex items-center gap-1 font-bold text-brand-700 transition group-hover:gap-2"
                    >
                      Pesan Layanan Ini <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Sticky Stage #2: Scroll ke bawah, layar tetap di tempat sambil galeri portofolio meluncur mulus ke samping
 */
function StickyPortfolioReel({ portfolios }) {
  const containerRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const maxShiftPct = portfolios.length > 2 ? Math.min(62, (portfolios.length - 1.6) * 24) : 18;
  const x = useTransform(smooth, [0, 1], ['0%', `-${maxShiftPct}%`]);

  if (!portfolios.length) return null;

  return (
    <section
      ref={containerRef}
      className="relative border-y border-slate-200/70 bg-[#F5EFE7] lg:h-[235vh]"
    >
      <div className="py-16 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-center lg:overflow-hidden lg:py-0">
        {/* Header Galeri */}
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Portofolio Terpilih</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-4xl">
              Karya Nyata yang Mendorong Bisnis Klien.
            </h2>
          </div>

          <div className="flex items-center gap-5">
            <div className="hidden items-center gap-2.5 lg:flex">
              <span className="text-xs font-medium text-slate-500">Scroll untuk geser karya</span>
              <div className="h-[3px] w-24 overflow-hidden rounded-full bg-brand-200/70">
                <motion.div style={{ scaleX: smooth, originX: 0 }} className="h-full w-full bg-brand-700" />
              </div>
            </div>
            <Link to="/portofolio" className="text-sm font-bold text-brand-700 hover:text-brand-900">
              Lihat Semua →
            </Link>
          </div>
        </div>

        {/* Desktop: Horizontal Scroll-Linked Track */}
        <div className="mt-10 hidden lg:block">
          <div className="mx-auto max-w-7xl px-8">
            <motion.div style={{ x }} className="flex gap-7 will-change-transform">
              {portfolios.map((pf) => (
                <article
                  key={pf.id}
                  className="group flex w-[470px] shrink-0 flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:border-brand-300 hover:shadow-xl hover:shadow-brand-950/10"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                    {pf.cover_image && (
                      <img
                        src={pf.cover_image}
                        alt={pf.title}
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                      />
                    )}
                    <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-brand-800 shadow-sm backdrop-blur">
                      {CATEGORY_LABELS[pf.category]} • {pf.industry}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-brand-600" />
                        {pf.client_name} • {pf.duration_label}
                      </p>
                      <h3 className="mt-2 text-xl font-extrabold text-[#1F1610] transition group-hover:text-brand-700">
                        {pf.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">{pf.summary}</p>
                    </div>

                    <div className="mt-5">
                      <div className="grid grid-cols-3 gap-2">
                        {(pf.results || []).slice(0, 3).map((r) => (
                          <div key={r.label} className="rounded-xl bg-[#F5EFE7] px-2.5 py-2">
                            <p className="text-sm font-extrabold text-brand-800">{r.metric}</p>
                            <p className="line-clamp-1 text-[10px] text-slate-500">{r.label}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                        <Link
                          to={`/portofolio/${pf.slug}`}
                          className="inline-flex items-center gap-1 font-bold text-brand-700 hover:text-brand-900"
                        >
                          Baca Studi Kasus <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          to={`/pesan?kategori=${pf.category}`}
                          className="font-semibold text-slate-500 hover:text-brand-700"
                        >
                          Pesan Serupa
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </motion.div>
          </div>
        </div>

        {/* Mobile / Tablet: Smooth Horizontal Swipe */}
        <div className="mt-8 flex gap-5 overflow-x-auto px-4 pb-2 snap-x no-scrollbar sm:px-6 lg:hidden">
          {portfolios.map((pf) => (
            <article
              key={pf.id}
              className="flex w-[84vw] max-w-[360px] shrink-0 snap-center flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm"
            >
              <div className="relative aspect-[16/10] bg-slate-100">
                {pf.cover_image && (
                  <img src={pf.cover_image} alt={pf.title} className="h-full w-full object-cover" />
                )}
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-brand-800">
                  {CATEGORY_LABELS[pf.category]}
                </span>
              </div>
              <div className="p-5">
                <p className="text-xs text-slate-500">{pf.client_name}</p>
                <h3 className="mt-1 text-base font-extrabold text-[#1F1610]">{pf.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{pf.summary}</p>
                <Link to={`/portofolio/${pf.slug}`} className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-brand-700">
                  Baca Studi Kasus <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const { settings } = useSite();
  const [services, setServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [portfolios, setPortfolios] = useState([]);
  const [clients, setClients] = useState([]);
  const [pkgCategory, setPkgCategory] = useState('website');

  useEffect(() => {
    Promise.all([
      api.get('/api/content/services').catch(() => ({ services: [] })),
      api.get('/api/content/packages').catch(() => ({ packages: [] })),
      api.get('/api/content/portfolios').catch(() => ({ portfolios: [] })),
      api.get('/api/content/clients?featured=true').catch(() => ({ clients: [] })),
    ]).then(([s, p, pf, cl]) => {
      setServices(s.services || []);
      setPackages(p.packages || []);
      setPortfolios(pf.portfolios || []);
      setClients(cl.clients || []);
    });
  }, []);

  const waHref = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
    `Halo ${settings.brand_name}, saya ingin konsultasi dan memesan pembuatan website/aplikasi.`
  )}`;

  const visiblePackages = packages.filter((p) =>
    pkgCategory === 'other' ? ['uiux', 'maintenance'].includes(p.category) : p.category === pkgCategory
  );

  return (
    <>
      <DocumentHead
        title="Software House Jasa Pembuatan Website & Aplikasi Profesional"
        description="Pesan website bisnis, toko online, aplikasi mobile Android & iOS, dan sistem custom bersama software house profesional Indonesia."
      />

      {/* ==================== 1. EDITORIAL LIGHT HERO ==================== */}
      <section className="relative overflow-x-clip bg-white">
        <EditorialWaveBackdrop />

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-16 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EASE_PREMIUM }}
                className="text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-[#1F1610] sm:text-5xl lg:text-[3.65rem]"
              >
                Software House Profesional untuk Wujudkan{' '}
                <span className="text-brand-700">Website &amp; Aplikasi</span> Bisnis Anda
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.12, ease: EASE_PREMIUM }}
                className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px]"
              >
                {settings.hero_subtitle}
              </motion.p>

              {/* Signature Pill CTAs */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.22, ease: EASE_PREMIUM }}
                className="mt-9 flex flex-wrap items-center gap-4"
              >
                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    to="/paket-harga"
                    className="group inline-flex items-center gap-3.5 rounded-full bg-brand-700 py-2.5 pl-7 pr-2.5 text-sm font-bold text-white shadow-md shadow-brand-900/15 transition hover:bg-brand-800 sm:text-[15px]"
                  >
                    <span>Pilih Paket &amp; Pesan</span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-700 transition duration-200 group-hover:translate-x-0.5">
                      <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
                    </span>
                  </Link>
                </motion.div>

                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    to="/layanan"
                    className="inline-flex items-center justify-center rounded-full border border-brand-300 bg-white/90 px-7 py-3.5 text-sm font-bold text-brand-800 transition hover:border-brand-500 hover:bg-brand-50/70 sm:text-[15px]"
                  >
                    Lihat Layanan
                  </Link>
                </motion.div>
              </motion.div>

              {/* Baris Fakta Ringkas Bersih (tanpa Midtrans & PDF sesuai permintaan) */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.36 }}
                className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-slate-200/80 pt-6 text-xs text-slate-600"
              >
                <div>
                  <span className="block text-base font-extrabold text-[#1F1610] tabular-nums">Rp 2,5 Jt</span>
                  <span>Website mulai dari</span>
                </div>
                <div className="hidden h-7 w-px bg-slate-200 sm:block" />
                <div>
                  <span className="block text-base font-extrabold text-brand-700">100%</span>
                  <span>Hak milik source code</span>
                </div>
                <div className="hidden h-7 w-px bg-slate-200 sm:block" />
                <div>
                  <span className="block text-base font-extrabold text-[#1F1610]">30 Hari</span>
                  <span>Garansi perbaikan bug</span>
                </div>
              </motion.div>
            </div>

            {/* Kanan: 4 Heksagon Keramik 3D Mengambang dengan Parallax Framer Motion */}
            <div className="lg:col-span-5">
              <HeroSculptedVisual />
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 2. STICKY STAGE #1: LAYANAN KAMI ==================== */}
      <StickyServicesSection services={services} />

      {/* ==================== 3. STICKY STAGE #2: GALERI PORTOFOLIO HORIZONTAL ==================== */}
      <StickyPortfolioReel portfolios={portfolios} />

      {/* ==================== 4. 3D TECH STACK CLOUD (SEPERTI FOTO 4) ==================== */}
      <TechStackCloud3D />

      {/* ==================== 5. PAKET & HARGA PILIHAN (WAJIB LOGIN SAAT PILIH) ==================== */}
      <section className="border-t border-slate-200/70 bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Paket &amp; Harga</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-4xl">
                  Harga Transparan, Tanpa Biaya Tersembunyi.
                </h2>
                <p className="mt-2 max-w-xl text-sm text-slate-600">
                  Pilih paket sesuai skala usaha Anda. Isi biodata kebutuhan terlebih dahulu — pembayaran dilakukan setelah penawaran resmi disepakati.
                </p>
              </div>

              <div className="inline-flex flex-wrap gap-1 rounded-full border border-slate-200 bg-[#FAF7F2] p-1">
                {[
                  { id: 'website', label: 'Website' },
                  { id: 'mobile', label: 'Mobile App' },
                  { id: 'custom_system', label: 'Sistem Custom' },
                  { id: 'other', label: 'UI/UX & Hosting' },
                ].map((t) => {
                  const active = pkgCategory === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPkgCategory(t.id)}
                      className={`relative rounded-full px-4 py-2 text-xs font-bold transition ${
                        active ? 'text-white' : 'text-slate-600 hover:text-brand-700'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="homeEditorialPkgTab"
                          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                          className="absolute inset-0 rounded-full bg-brand-700"
                        />
                      )}
                      <span className="relative z-10">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Reveal>

          <AnimatePresence mode="wait">
            <motion.div
              key={pkgCategory}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.32, ease: EASE_PREMIUM }}
              className="mt-10 grid gap-6 md:grid-cols-3"
            >
              {visiblePackages.slice(0, 3).map((pkg, idx) => (
                <motion.div
                  key={pkg.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06, duration: 0.4, ease: EASE_PREMIUM }}
                  whileHover={{ y: -5, transition: { type: 'spring', stiffness: 300, damping: 24 } }}
                  className={`flex flex-col justify-between rounded-3xl border p-7 transition ${
                    pkg.is_featured
                      ? 'border-brand-500 bg-[#FDFBF8] shadow-lg shadow-brand-950/8 ring-1 ring-brand-200'
                      : 'border-slate-200/80 bg-white hover:border-brand-300 hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-500">{pkg.estimated_duration_label}</span>
                      {pkg.is_featured && (
                        <span className="rounded-full bg-brand-100 px-3 py-0.5 text-[11px] font-bold text-brand-800">
                          Paling Diminati
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-xl font-extrabold text-[#1F1610]">{pkg.name}</h3>
                    <div className="mt-4 border-y border-slate-100 py-4">
                      {pkg.price_prefix && <p className="text-xs text-slate-500">{pkg.price_prefix}</p>}
                      <p className="tabular-nums text-3xl font-extrabold text-[#1F1610]">
                        {formatIDR(pkg.price)}
                        {pkg.billing_cycle === 'bulanan' && (
                          <span className="text-sm font-medium text-slate-500"> /bulan</span>
                        )}
                      </p>
                    </div>

                    <p className="mt-4 text-xs leading-relaxed text-slate-600">{pkg.summary}</p>

                    <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                      {(pkg.features || []).slice(0, 4).map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-7 pt-2">
                    <Link
                      to={`/pesan/${pkg.slug}`}
                      className={pkg.is_featured ? 'btn-primary w-full py-3' : 'btn-secondary w-full py-3'}
                    >
                      {!user && <Lock className="h-3.5 w-3.5" />}
                      {user ? 'Pesan Paket Ini' : 'Masuk & Pilih Paket'}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <p className="mt-2.5 text-center text-[11px] text-slate-500">
                      {user
                        ? 'Isi biodata usaha dulu • Belum langsung bayar'
                        : 'Wajib masuk / daftar akun terlebih dahulu'}
                    </p>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>

          <div className="mt-10 text-center">
            <Link to="/paket-harga" className="text-sm font-bold text-brand-700 hover:text-brand-900">
              Lihat seluruh paket, skema pembayaran &amp; FAQ lengkap →
            </Link>
          </div>
        </div>
      </section>

      {/* ==================== 6. LOGO KLIEN YANG MEMPERCAYAI KAMI (BERSIH HANYA LOGO) ==================== */}
      {clients.length > 0 && (
        <section className="border-t border-slate-200/70 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Klien Kami</p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1F1610] sm:text-3xl">
                    Dipercaya Berbagai Perusahaan &amp; Brand.
                  </h2>
                </div>
                <Link to="/klien" className="text-sm font-bold text-brand-700 hover:text-brand-900">
                  Lihat Semua Klien →
                </Link>
              </div>
            </Reveal>

            <div className="mt-14">
              <ClientLogoWall clients={clients.slice(0, 15)} />
            </div>
          </div>
        </section>
      )}

      {/* ==================== 7. CARA PEMESANAN (4 LANGKAH BERSIH) ==================== */}
      <section className="border-t border-slate-200/70 bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Cara Pemesanan</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-4xl">
                Alur Sederhana, Transparan dari Awal hingga Tayang.
              </h2>
            </div>
          </Reveal>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {ORDER_STEPS.map((step, idx) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.08, ease: EASE_PREMIUM }}
                className="rounded-3xl border border-slate-200/80 bg-[#FDFBF8] p-6"
              >
                <span className="font-mono text-xs font-bold text-brand-700">{step.num}</span>
                <div className="mt-3 h-px w-10 bg-brand-200" />
                <h3 className="mt-4 text-base font-extrabold text-[#1F1610]">{step.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 8. CTA AKHIR (PANEL PLUM ELEGAN) ==================== */}
      <section className="bg-white pb-20 pt-4">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] bg-[#24160E] px-6 py-14 text-white sm:px-14 sm:py-20">
              <svg
                aria-hidden="true"
                viewBox="0 0 800 400"
                fill="none"
                className="pointer-events-none absolute -right-16 top-0 h-full opacity-20"
              >
                {[0, 26, 52, 78, 104, 130].map((o) => (
                  <path
                    key={o}
                    d={`M ${120 + o} -40 C ${260 + o} 120, ${180 + o} 280, ${380 + o} 440`}
                    stroke="#CFAF8F"
                    strokeWidth="1.2"
                  />
                ))}
              </svg>

              <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-300">Siap Memulai?</p>
                  <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                    Wujudkan Website &amp; Aplikasi Bisnis Anda Bersama Tim Kami.
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                    Mulai dari memilih paket yang sesuai, atau diskusikan langsung kebutuhan proyek Anda lewat WhatsApp tanpa biaya konsultasi.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-3.5">
                  <Link
                    to="/paket-harga"
                    className="group inline-flex items-center gap-3 rounded-full bg-white py-2.5 pl-6 pr-2.5 text-sm font-bold text-brand-800 shadow-lg transition hover:bg-brand-50"
                  >
                    <span>Pilih Paket Sekarang</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-white transition group-hover:translate-x-0.5">
                      <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
                    </span>
                  </Link>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Konsultasi WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
