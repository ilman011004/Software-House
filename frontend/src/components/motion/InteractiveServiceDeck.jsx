import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Smartphone, Layers, Palette, Shield, CheckCircle2, ArrowRight, Clock } from 'lucide-react';
import { formatIDR } from '../../lib/format';
import { EASE_PREMIUM } from './MotionPrimitives';

const SERVICE_ICONS = {
  globe: Globe,
  smartphone: Smartphone,
  layers: Layers,
  palette: Palette,
  shield: Shield,
};

/**
 * Interactive Horizontal-Slide Service Explorer
 * Menggantikan tumpukan kartu vertikal panjang — klik tab layanan untuk animasi slide mulus ke kanan!
 */
export function InteractiveServiceDeck({ services = [] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = services[activeIndex] || services[0];

  if (!active) return null;
  const ActiveIcon = SERVICE_ICONS[active.icon] || Globe;

  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-12">
      {/* Left Interactive Selector List */}
      <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar lg:col-span-5 lg:flex-col lg:overflow-visible lg:pb-0">
        {services.map((svc, idx) => {
          const Icon = SERVICE_ICONS[svc.icon] || Globe;
          const isActive = idx === activeIndex;
          return (
            <button
              key={svc.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative flex shrink-0 items-center gap-3.5 rounded-2xl border p-4 text-left transition lg:w-full ${
                isActive
                  ? 'border-brand-400 bg-white text-slate-900 shadow-lg shadow-brand-600/10'
                  : 'border-slate-200/80 bg-white/60 text-slate-600 hover:border-brand-200 hover:bg-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="serviceActiveIndicator"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="absolute inset-y-2.5 left-1.5 hidden w-1 rounded-full bg-brand-700 lg:block"
                />
              )}
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                  isActive
                    ? 'bg-brand-700 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold text-brand-600">0{idx + 1}</p>
                <p className="truncate text-sm font-extrabold text-slate-900">{svc.title}</p>
                <p className="hidden truncate text-xs text-slate-500 lg:block">
                  Mulai {formatIDR(svc.starting_price)} • {svc.estimated_duration}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Right Animated Showcase Stage */}
      <div className="lg:col-span-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.35, ease: EASE_PREMIUM }}
            className="card relative flex h-full flex-col justify-between overflow-hidden border-brand-200/80 p-6 sm:p-8 shadow-xl shadow-brand-900/5"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-200/40 blur-3xl" />

            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3.5 py-1.5 text-xs font-bold text-brand-800">
                  <ActiveIcon className="h-4 w-4 text-brand-600" />
                  Layanan 0{activeIndex + 1}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                  <Clock className="h-3.5 w-3.5 text-brand-600" />
                  {active.estimated_duration}
                </span>
              </div>

              <h3 className="mt-5 text-2xl font-extrabold text-slate-900">{active.title}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{active.description}</p>

              <div className="mt-6">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Termasuk dalam Pengerjaan:</p>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {(active.deliverables || []).map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                {(active.tech_stack || []).map((t) => (
                  <span key={t} className="rounded-lg border border-brand-100 bg-brand-50/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-brand-800">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative mt-8 flex flex-col justify-between gap-4 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-medium text-slate-500">Investasi mulai dari</p>
                <p className="tabular-nums text-2xl font-extrabold text-[#171321]">
                  {formatIDR(active.starting_price)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link to="/paket-harga" className="btn-secondary px-4 py-2.5 text-xs">
                  Bandingkan Paket
                </Link>
                <Link to={`/pesan?kategori=${active.category}`} className="btn-primary px-5 py-2.5 text-xs">
                  Pesan Layanan Ini <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
