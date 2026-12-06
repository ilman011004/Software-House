import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';
import { Reveal } from '../../components/motion/MotionPrimitives';
import { InteractiveServiceDeck } from '../../components/motion/InteractiveServiceDeck';

const WORK_STEPS = [
  { title: 'Ceritakan kebutuhan', description: 'Pilih layanan dan sampaikan tujuan usaha Anda.' },
  { title: 'Sepakati rencana', description: 'Tim menyusun lingkup kerja, jadwal, dan penawaran untuk Anda tinjau.' },
  { title: 'Bangun dan serahkan', description: 'Pengerjaan ditinjau bersama sebelum hasil diserahkan.' },
];

export function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/content/services')
      .then((data) => setServices(data.services || []))
      .catch((err) => setError(err.message || 'Layanan belum dapat dimuat.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <DocumentHead
        title="Layanan Pengembangan Web, Aplikasi Mobile & Sistem Custom"
        description="Lihat layanan pembuatan website, aplikasi mobile, sistem usaha, desain UI/UX, dan pemeliharaan."
      />

      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF7F2] py-16">
        <EditorialWaveBackdrop opacity={0.55} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Layanan Kami</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-5xl">
            Solusi Digital untuk <span className="text-brand-700">Kebutuhan Usaha</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
            Pilih layanan yang sesuai. Kami membantu merencanakan, membangun, dan menyerahkan solusi digital yang dibutuhkan bisnis Anda.
          </p>
          <Link to="/paket-harga" className="btn-primary mt-6">
            Lihat Paket &amp; Harga <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-14 px-4 py-14 sm:px-6 lg:px-8">
        {loading ? (
          <div className="card h-80 animate-pulse bg-slate-100" aria-label="Memuat layanan" />
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">{error}</div>
        ) : services.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-sm text-slate-600">
            Informasi layanan sedang disiapkan.
          </div>
        ) : (
          <>
            <Reveal>
              <InteractiveServiceDeck services={services} />
            </Reveal>

            <section aria-labelledby="work-process-heading">
              <h2 id="work-process-heading" className="text-2xl font-extrabold text-slate-900">Alur Kerja Singkat</h2>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {WORK_STEPS.map((step, index) => (
                  <article key={step.title} className="card p-5">
                    <span className="font-mono text-xs font-bold text-brand-700">0{index + 1}</span>
                    <h3 className="mt-2 font-bold text-slate-900">{step.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.description}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        <div className="flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-brand-950">Belum yakin layanan mana yang cocok?</h2>
            <p className="mt-1 text-sm text-brand-800">Ceritakan kebutuhan Anda, lalu tim kami membantu menentukan langkah berikutnya.</p>
          </div>
          <Link to="/pesan" className="btn-primary shrink-0">
            Konsultasi Sekarang <CheckCircle2 className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
