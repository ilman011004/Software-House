import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { DocumentHead } from '../../components/seo/DocumentHead';

export function NotFoundPage() {
  return (
    <>
      <DocumentHead title="Halaman Tidak Ditemukan (404)" />
      <section className="mx-auto max-w-xl px-4 py-24 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <Compass className="h-7 w-7" />
        </span>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-brand-700">Error 404</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Halaman Tidak Ditemukan</h1>
        <p className="mt-2 text-sm text-slate-600">
          Tautan yang Anda buka mungkin sudah dipindahkan atau tidak tersedia.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/" className="btn-primary">
            <ArrowLeft className="h-4 w-4" /> Kembali ke Beranda
          </Link>
          <Link to="/kirim-brief" className="btn-secondary">Kirim Brief Proyek</Link>
        </div>
      </section>
    </>
  );
}
