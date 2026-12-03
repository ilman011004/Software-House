import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Clock, Sparkles } from 'lucide-react';
import { CATEGORY_LABELS } from '../../lib/format';

/**
 * Trendy Horizontal-Scroll-on-Vertical-Scroll Showcase (Desktop)
 * + Native Horizontal Snap Carousel (Mobile)
 * Saat pengunjung scroll ke bawah di bagian Portofolio, kartu-kartu besar meluncur secara HORIZONTAL ke samping!
 */
export function HorizontalShowcase({ portfolios = [] }) {
  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, { stiffness: 110, damping: 24, mass: 0.5 });
  const x = useTransform(smoothProgress, [0, 1], ['0%', '-62%']);
  const barWidth = useTransform(smoothProgress, [0, 1], ['12%', '100%']);

  return (
    <section
      ref={sectionRef}
      className="relative bg-obsidian-950 text-white lg:h-[260vh]"
    >
      {/* Ambient Purple + Cyan Glow */}
      <div className="pointer-events-none sticky top-0 h-screen overflow-hidden hidden lg:flex lg:flex-col lg:justify-center">
        <div className="pointer-events-none absolute -left-32 top-1/4 h-96 w-96 rounded-full bg-brand-600/20 blur-[120px]" />
        <div className="pointer-events-none absolute -right-24 bottom-10 h-96 w-96 rounded-full bg-cyan-500/15 blur-[120px]" />
        <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-50" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-6 lg:px-8">
          <div className="flex items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-500/15 px-3 py-1 text-xs font-semibold text-brand-200">
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                Portofolio &amp; Studi Kasus • Scroll ke Bawah untuk Geser Samping →
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white xl:text-4xl">
                Karya Digital yang <span className="text-gradient-purple">Terbukti Menghasilkan</span>
              </h2>
            </div>
            <Link
              to="/portofolio"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white backdrop-blur transition hover:border-brand-400 hover:bg-brand-600/20"
            >
              Semua Studi Kasus <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Horizontal Moving Track */}
        <div className="relative z-10 mt-10 pl-8 xl:pl-[max(2rem,calc((100vw-80rem)/2+2rem))]">
          <motion.div style={{ x }} className="flex w-max gap-6 pr-24">
            {portfolios.map((pf, idx) => (
              <Link
                key={pf.id}
                to={`/portofolio/${pf.slug}`}
                className="group glass-dark relative flex w-[420px] xl:w-[470px] shrink-0 flex-col overflow-hidden transition duration-300 hover:border-brand-400/60 hover:bg-white/[0.07]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-obsidian-900">
                  {pf.cover_image && (
                    <img
                      src={pf.cover_image}
                      alt={pf.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/20 to-transparent" />
                  <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-obsidian-950/70 px-3 py-1 font-mono text-[11px] font-bold text-brand-200 backdrop-blur">
                    0{idx + 1} • {CATEGORY_LABELS[pf.category] || pf.category}
                  </span>
                  <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition group-hover:bg-brand-600 group-hover:border-brand-500">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{pf.client_name} • {pf.industry}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-cyan-300" />{pf.duration_label}</span>
                    </div>
                    <h3 className="mt-2 text-lg font-extrabold text-white group-hover:text-brand-300 transition">
                      {pf.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-300">{pf.summary}</p>
                  </div>

                  {Array.isArray(pf.results) && pf.results[0] && (
                    <div className="mt-5 flex items-center justify-between rounded-xl border border-brand-400/20 bg-brand-500/10 px-4 py-3">
                      <div>
                        <p className="text-base font-extrabold text-cyan-300">{pf.results[0].metric}</p>
                        <p className="text-[11px] text-slate-300">{pf.results[0].label}</p>
                      </div>
                      <span className="text-xs font-bold text-brand-200 group-hover:translate-x-1 transition">
                        Detail →
                      </span>
                    </div>
                  )}
                </div>
              </Link>
            ))}

            {/* Final CTA Card at end of Horizontal Track */}
            <div className="flex w-[380px] shrink-0 flex-col justify-between rounded-2xl border border-brand-400/40 bg-gradient-to-br from-brand-700 via-brand-800 to-fuchsia-800 p-8 shadow-2xl">
              <div>
                <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                  Giliran Bisnis Anda
                </span>
                <h3 className="mt-4 text-2xl font-extrabold leading-tight text-white">
                  Punya Ide Website atau Aplikasi Sendiri?
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-brand-100">
                  Pilih paket yang cocok, isi biodata usaha Anda, dan wujudkan produk digital berikutnya bersama tim engineering kami.
                </p>
              </div>
              <div className="space-y-2.5">
                <Link
                  to="/paket-harga"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-extrabold text-brand-900 shadow-lg transition hover:bg-brand-50"
                >
                  Pilih Paket &amp; Pesan Sekarang <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/pesan"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"
                >
                  Ajukan Sistem Custom
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Horizontal Progress Indicator */}
        <div className="relative z-10 mx-auto mt-8 w-full max-w-7xl px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <span className="font-mono text-[11px] text-slate-400">GESER HORIZONTAL</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                style={{ width: barWidth }}
                className="h-full rounded-full bg-gradient-to-r from-brand-400 via-fuchsia-400 to-cyan-300"
              />
            </div>
            <span className="font-mono text-[11px] text-brand-200">{portfolios.length} KARYA</span>
          </div>
        </div>
      </div>

      {/* Mobile / Tablet Native Horizontal Swipe Carousel */}
      <div className="px-4 py-14 sm:px-6 lg:hidden">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-500/15 px-3 py-1 text-xs font-semibold text-brand-200">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
          Geser ke Samping →
        </span>
        <h2 className="mt-3 text-2xl font-extrabold text-white">
          Karya Digital yang <span className="text-gradient-purple">Terbukti Menghasilkan</span>
        </h2>

        <div className="no-scrollbar mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
          {portfolios.map((pf) => (
            <Link
              key={pf.id}
              to={`/portofolio/${pf.slug}`}
              className="glass-dark w-[85vw] max-w-sm shrink-0 snap-center overflow-hidden"
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-obsidian-900">
                {pf.cover_image && (
                  <img src={pf.cover_image} alt={pf.title} loading="lazy" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="p-5">
                <p className="text-xs font-bold text-cyan-300">{CATEGORY_LABELS[pf.category]} • {pf.duration_label}</p>
                <h3 className="mt-1.5 text-base font-extrabold text-white">{pf.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-300">{pf.summary}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
