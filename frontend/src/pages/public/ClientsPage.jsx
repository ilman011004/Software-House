import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';
import { ClientLogoWall } from '../../components/ui/ClientLogoWall';
import { EASE_PREMIUM } from '../../components/motion/MotionPrimitives';

export function ClientsPage() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [industry, setIndustry] = useState('all');

  useEffect(() => {
    api
      .get('/api/content/clients')
      .then((d) => setClients(d.clients || []))
      .finally(() => setLoading(false));
  }, []);

  const industries = useMemo(() => {
    const uniq = Array.from(new Set(clients.map((c) => c.industry).filter(Boolean)));
    return ['all', ...uniq];
  }, [clients]);

  const filtered = industry === 'all' ? clients : clients.filter((c) => c.industry === industry);

  return (
    <>
      <DocumentHead
        title="Klien & Perusahaan yang Mempercayai Kami"
        description="Daftar logo perusahaan, UMKM, instansi, dan brand yang telah mempercayakan pembuatan website, aplikasi mobile, dan sistem digital bersama kami."
      />

      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF7F2] py-16">
        <EditorialWaveBackdrop opacity={0.55} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Klien Kami</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-5xl">
            Dipercaya Berbagai <span className="text-brand-700">Perusahaan &amp; Brand</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Perusahaan, instansi, dan brand yang telah mempercayakan pengembangan website, aplikasi mobile, serta sistem digital mereka kepada tim kami.
          </p>

          {industries.length > 1 && (
            <div className="mt-7 inline-flex flex-wrap gap-1 rounded-full border border-slate-200 bg-white p-1.5 shadow-sm">
              {industries.map((ind) => {
                const active = industry === ind;
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => setIndustry(ind)}
                    className={`relative rounded-full px-4 py-2 text-xs font-bold transition ${
                      active ? 'text-white' : 'text-slate-600 hover:text-brand-700'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="clientsIndustryPill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-full bg-brand-700"
                      />
                    )}
                    <span className="relative z-10">{ind === 'all' ? 'Semua' : ind}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:grid-cols-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Belum ada logo klien yang ditampilkan.
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={industry}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: EASE_PREMIUM }}
              >
                <ClientLogoWall clients={filtered} />
              </motion.div>
            </AnimatePresence>
          )}

          <div className="mt-20 rounded-3xl border border-brand-200/80 bg-[#FAF7F2] p-8 sm:flex sm:items-center sm:justify-between sm:gap-6">
            <div>
              <h3 className="text-xl font-extrabold text-[#1F1610]">Ingin Bisnis Anda Bergabung Berikutnya?</h3>
              <p className="mt-1 text-sm text-slate-600">
                Pilih paket website atau aplikasi yang sesuai kebutuhan usaha Anda sekarang.
              </p>
            </div>
            <Link to="/paket-harga" className="btn-primary mt-5 shrink-0 px-6 py-3 sm:mt-0">
              Lihat Paket &amp; Pesan <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
