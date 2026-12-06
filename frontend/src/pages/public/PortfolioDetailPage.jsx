import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Building2, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import { CATEGORY_LABELS } from '../../lib/format';
import { DocumentHead } from '../../components/seo/DocumentHead';

export function PortfolioDetailPage() {
  const { slug } = useParams();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/api/content/portfolios/${slug}`)
      .then((d) => setItem(d.portfolio))
      .catch((e) => setError(e.message));
  }, [slug]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="text-slate-600">{error}</p>
        <Link to="/portofolio" className="btn-secondary mt-4">Kembali ke Portofolio</Link>
      </div>
    );
  }

  if (!item) {
    return <div className="mx-auto max-w-4xl px-4 py-20 text-center text-slate-500">Memuat studi kasus...</div>;
  }

  return (
    <>
      <DocumentHead title={item.seo_title || item.title} description={item.seo_description || item.summary} />

      <article className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <Link to="/portofolio" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Semua Portofolio
        </Link>

        <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
          <span className="rounded-full bg-brand-50 px-3 py-1 text-brand-700">{CATEGORY_LABELS[item.category]}</span>
          <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5" />{item.client_name} ({item.industry})</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />Durasi: {item.duration_label}</span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{item.title}</h1>
        <p className="mt-3 text-lg text-slate-600">{item.summary}</p>
        {item.live_url && (
          <a href={item.live_url} target="_blank" rel="noopener noreferrer" className="btn-primary mt-5">
            Kunjungi Website <ExternalLink className="h-4 w-4" />
          </a>
        )}

        {item.cover_image && (
          <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <img src={item.cover_image} alt={item.title} className="max-h-[460px] w-full object-cover" />
          </div>
        )}

        {/* Metrics */}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {(item.results || []).map((r) => (
            <div key={r.label} className="card p-5 text-center">
              <p className="text-2xl font-extrabold text-brand-700">{r.metric}</p>
              <p className="mt-1 text-xs text-slate-600">{r.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <div className="card p-6">
            <h2 className="text-lg font-extrabold text-slate-900">Tantangan Bisnis</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.challenge}</p>
          </div>
          <div className="card p-6">
            <h2 className="text-lg font-extrabold text-slate-900">Solusi yang Dibangun</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.solution}</p>
          </div>
        </div>

        <div className="card mt-8 p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">Teknologi yang Digunakan</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {(item.tech_stack || []).map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold text-slate-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl bg-slate-900 p-6 text-white sm:flex-row sm:items-center">
          <div>
            <h3 className="text-lg font-bold">Ingin membangun solusi serupa untuk bisnis Anda?</h3>
            <p className="mt-1 text-sm text-slate-300">Kirim brief sekarang dan dapatkan estimasi anggaran otomatis.</p>
          </div>
          <Link to={`/pesan?kategori=${item.category}`} className="btn-primary shrink-0">
            Pesan Solusi Serupa <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </article>
    </>
  );
}
