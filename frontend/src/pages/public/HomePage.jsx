import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'framer-motion';
import {
  ArrowLeft,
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
  ExternalLink,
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
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  const draggedRef = useRef(false);

  if (!portfolios.length) return null;

  const scrollTrack = (direction) => {
    const track = trackRef.current;
    if (track) track.scrollBy({ left: direction * Math.max(track.clientWidth * 0.8, 320), behavior: 'smooth' });
  };

  const handlePointerDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, scrollLeft: event.currentTarget.scrollLeft };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return;
    const distance = event.clientX - dragRef.current.startX;
    if (Math.abs(distance) > 5) draggedRef.current = true;
    if (draggedRef.current) event.currentTarget.scrollLeft = dragRef.current.scrollLeft - distance;
  };

  const handlePointerEnd = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  return (
    <section className="border-y border-slate-200/70 bg-[#F5EFE7] py-14 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Portofolio Terpilih</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-4xl">
              Karya Nyata untuk Bisnis Klien.
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => scrollTrack(-1)} aria-label="Geser portofolio sebelumnya" className="btn-secondary h-10 w-10 p-0">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => scrollTrack(1)} aria-label="Geser portofolio berikutnya" className="btn-secondary h-10 w-10 p-0">
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link to="/portofolio" className="ml-1 text-sm font-bold text-brand-700 hover:text-brand-900">
              Lihat Semua →
            </Link>
          </div>
        </div>

        <div
          id="homepage-portfolio-track"
          ref={trackRef}
          role="region"
          aria-label="Portofolio terpilih. Gunakan tombol panah kiri dan kanan untuk menggeser."
          tabIndex={0}
          className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-4 touch-pan-x focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onClickCapture={(event) => {
            if (draggedRef.current) {
              event.preventDefault();
              event.stopPropagation();
              draggedRef.current = false;
            }
          }}
          onWheel={(event) => {
            if (event.shiftKey) {
              event.preventDefault();
              event.currentTarget.scrollLeft += event.deltaY || event.deltaX;
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              scrollTrack(event.key === 'ArrowRight' ? 1 : -1);
            }
          }}
        >
          {portfolios.map((pf) => (
            <article
              key={pf.id}
              className="group flex w-[84vw] max-w-[360px] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition hover:border-brand-300 hover:shadow-xl hover:shadow-brand-950/10 sm:w-[420px] sm:max-w-none lg:w-[470px]"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                {pf.cover_image && <img src={pf.cover_image} alt={pf.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />}
                <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-brand-800 shadow-sm">
                  {CATEGORY_LABELS[pf.category]} • {pf.industry}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-brand-600" /> {pf.client_name} • {pf.duration_label}
                  </p>
                  <h3 className="mt-2 text-lg font-extrabold text-[#1F1610] transition group-hover:text-brand-700">{pf.title}</h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">{pf.summary}</p>
                </div>
                <div className="mt-5">
                  {(pf.results || []).length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {(pf.results || []).slice(0, 3).map((result) => (
                        <div key={result.label} className="rounded-xl bg-[#F5EFE7] px-2.5 py-2">
                          <p className="text-sm font-extrabold text-brand-800">{result.metric}</p>
                          <p className="line-clamp-1 text-[10px] text-slate-500">{result.label}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
                    <Link to={`/portofolio/${pf.slug}`} className="inline-flex items-center gap-1 font-bold text-brand-700 hover:text-brand-900">
                      Baca Studi Kasus <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    {pf.live_url && (
                      <a href={pf.live_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-brand-700">
                        Kunjungi Website <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <Link to={`/pesan?kategori=${pf.category}`} className="font-semibold text-slate-500 hover:text-brand-700">
                      Pesan Serupa
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
          <div className="flex w-[84vw] max-w-[360px] shrink-0 snap-start flex-col justify-between rounded-3xl bg-gradient-to-br from-brand-700 to-fuchsia-800 p-6 text-white sm:w-[380px] sm:max-w-none sm:p-8">
            <div>
              <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold">Giliran Bisnis Anda</span>
              <h3 className="mt-4 text-xl font-extrabold leading-tight sm:text-2xl">Punya ide website atau aplikasi?</h3>
              <p className="mt-3 text-sm leading-relaxed text-brand-100">Pilih paket atau ceritakan kebutuhan bisnis Anda kepada tim kami.</p>
            </div>
            <div className="mt-6 space-y-2.5">
              <Link to="/paket-harga" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-brand-900">
                Lihat Paket &amp; Harga <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/pesan" className="inline-flex w-full items-center justify-center rounded-xl border border-white/30 px-5 py-3 text-xs font-bold text-white hover:bg-white/10">
                Konsultasi
              </Link>
            </div>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">Geser ke samping untuk melihat karya lainnya.</p>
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
                  Pilih paket sesuai skala usaha Anda. Setelah pesanan disetujui, proyek mulai dikerjakan dan tagihan dibayar sesuai jadwal.
                </p>
              </div>

              <div className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-[#FAF7F2] p-1 sm:grid-cols-4 sm:rounded-full lg:w-fit lg:shrink-0">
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
                      className={`relative flex min-w-0 items-center justify-center whitespace-nowrap rounded-full px-3 py-2 text-xs font-bold transition ${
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
