import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Clock, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import { CATEGORY_LABELS } from '../../lib/format';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';
import { EASE_PREMIUM } from '../../components/motion/MotionPrimitives';

export function PortfolioPage() {
  const [portfolios, setPortfolios] = useState([]);
  const [category, setCategory] = useState('all');

  useEffect(() => {
    const q = category === 'all' ? '' : `?category=${category}`;
    api.get(`/api/content/portfolios${q}`).then((d) => setPortfolios(d.portfolios || []));
  }, [category]);

  return (
    <>
      <DocumentHead
        title="Portofolio & Studi Kasus Proyek"
        description="Lihat studi kasus nyata pengembangan toko online, sistem ERP logistik, aplikasi mobile startup, dan desain UI/UX."
      />
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF7F2] py-16">
        <EditorialWaveBackdrop opacity={0.55} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Studi Kasus Terpilih</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-5xl">
            Portofolio &amp; <span className="text-brand-700">Dampak Bisnis Nyata</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Kami mengukur keberhasilan bukan hanya dari estetika, melainkan dari peningkatan konversi, efisiensi operasional, dan stabilitas sistem.
          </p>

          <div className="mt-7 inline-flex flex-wrap gap-1 rounded-full border border-slate-200 bg-white p-1.5 shadow-sm">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'website', label: 'Website' },
              { id: 'mobile', label: 'Aplikasi Mobile' },
              { id: 'custom_system', label: 'Sistem Custom' },
              { id: 'uiux', label: 'Desain UI/UX' },
            ].map((t) => {
              const active = category === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCategory(t.id)}
                  className={`relative rounded-full px-4 py-2 text-xs font-bold transition ${
                    active ? 'text-white' : 'text-slate-600 hover:text-brand-700'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="portfolioCategoryPill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-brand-700 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={category}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: EASE_PREMIUM }}
            className="grid gap-6 md:grid-cols-2"
          >
            {portfolios.map((pf) => (
              <article key={pf.id} className="card group overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-xl hover:shadow-brand-700/10">
                <Link to={`/portofolio/${pf.slug}`} className="block">
                  <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100">
                    {pf.cover_image && (
                      <img src={pf.cover_image} alt={pf.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    )}
                  </div>
                  <div className="p-6">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-bold text-brand-700">{CATEGORY_LABELS[pf.category]} • {pf.industry}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{pf.duration_label}</span>
                    </div>
                    <h2 className="mt-2 text-xl font-extrabold text-slate-900 group-hover:text-brand-700">{pf.title}</h2>
                    <p className="mt-2 text-sm text-slate-600">{pf.summary}</p>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      {(pf.results || []).slice(0, 3).map((r) => (
                        <div key={r.label} className="rounded-xl bg-brand-50/60 p-2.5">
                          <p className="text-sm font-extrabold text-brand-700">{r.metric}</p>
                          <p className="mt-0.5 text-[11px] leading-tight text-slate-600">{r.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </Link>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-4">
                  <Link to={`/portofolio/${pf.slug}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-700">
                    Baca studi kasus lengkap <ArrowRight className="h-4 w-4" />
                  </Link>
                  {pf.live_url && (
                    <a href={pf.live_url} target="_blank" rel="noopener noreferrer" className="btn-secondary px-3.5 py-2 text-xs">
                      Kunjungi Website <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </motion.div>
        </AnimatePresence>
      </section>
    </>
  );
}
