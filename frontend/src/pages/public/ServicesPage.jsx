import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight, Globe, Smartphone, Layers, Palette, Shield, Clock } from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';
import { Reveal, StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives';
import { InteractiveServiceDeck } from '../../components/motion/InteractiveServiceDeck';

const ICONS = { globe: Globe, smartphone: Smartphone, layers: Layers, palette: Palette, shield: Shield };

export function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/content/services')
      .then((d) => setServices(d.services || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <DocumentHead
        title="Layanan Pengembangan Web, Aplikasi Mobile & Sistem Custom"
        description="Layanan profesional pembuatan website, aplikasi mobile Android & iOS, sistem custom ERP, desain UI/UX, serta pemeliharaan & hosting."
      />

      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF9FD] py-16">
        <EditorialWaveBackdrop opacity={0.55} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Layanan Engineering Lengkap</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#171321] sm:text-5xl">
            Solusi Teknologi <span className="text-brand-700">Terukur &amp; Siap Skalabilitas</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Seluruh pengerjaan ditangani langsung tim internal kami dengan kepemilikan source code penuh, kontrak resmi, dan standar keamanan data UU PDP.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-16">
        {loading ? (
          <div className="space-y-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card h-56 animate-pulse bg-slate-100" />
            ))}
          </div>
        ) : (
          <>
            <Reveal>
              <InteractiveServiceDeck services={services} />
            </Reveal>

            <div>
              <Reveal>
                <h2 className="text-xl font-extrabold text-slate-900">Ringkasan Semua Kategori Layanan</h2>
              </Reveal>
              <StaggerGroup className="mt-6 space-y-5">
                {services.map((svc) => {
                  const Icon = ICONS[svc.icon] || Globe;
                  return (
                    <StaggerItem key={svc.id}>
                      <article className="card overflow-hidden p-6 transition hover:border-brand-300 hover:shadow-md sm:p-8">
                        <div className="grid gap-8 lg:grid-cols-12">
                          <div className="lg:col-span-7">
                            <div className="flex items-center gap-3">
                              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-700 to-fuchsia-600 text-white shadow-sm">
                                <Icon className="h-5 w-5" />
                              </span>
                              <div>
                                <h3 className="text-xl font-extrabold text-slate-900">{svc.title}</h3>
                                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                                  <Clock className="h-3.5 w-3.5 text-brand-600" />
                                  Estimasi durasi: {svc.estimated_duration}
                                </p>
                              </div>
                            </div>
                            <p className="mt-4 text-sm leading-relaxed text-slate-600">{svc.description}</p>

                            <div className="mt-5 flex flex-wrap gap-2">
                              {(svc.tech_stack || []).map((tech) => (
                                <span key={tech} className="rounded-lg border border-brand-100 bg-brand-50/70 px-2.5 py-1 font-mono text-xs font-semibold text-brand-800">
                                  {tech}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/80 p-5 lg:col-span-5">
                            <div>
                              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Yang Anda Dapatkan</p>
                              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                                {(svc.deliverables || []).map((item) => (
                                  <li key={item} className="flex items-start gap-2">
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                              <div>
                                <p className="text-xs text-slate-500">Mulai dari</p>
                                <p className="tabular-nums text-xl font-extrabold text-gradient-brand">{formatIDR(svc.starting_price)}</p>
                              </div>
                              <div className="flex gap-2">
                                <Link to="/paket-harga" className="btn-secondary px-3.5 py-2 text-xs">
                                  Paket Harga
                                </Link>
                                <Link to={`/pesan?kategori=${svc.category}`} className="btn-primary px-4 py-2 text-xs">
                                  Pesan Layanan
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        </div>
                      </article>
                    </StaggerItem>
                  );
                })}
              </StaggerGroup>
            </div>
          </>
        )}
      </section>
    </>
  );
}
