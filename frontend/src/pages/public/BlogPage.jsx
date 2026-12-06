import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Clock, ArrowRight, BookOpen } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID } from '../../lib/format';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';

export function BlogPage() {
  const [posts, setPosts] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/content/blog')
      .then((data) => setPosts(data.posts || []))
      .catch((err) => setError(err.message || 'Artikel belum dapat dimuat.'))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => [...new Set(posts.map((post) => post.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id')),
    [posts]
  );
  const visiblePosts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id');
    return posts.filter((post) => {
      if (category !== 'all' && post.category !== category) return false;
      if (!query) return true;
      return `${post.title} ${post.excerpt} ${(post.tags || []).join(' ')}`.toLocaleLowerCase('id').includes(query);
    });
  }, [category, posts, search]);

  return (
    <>
      <DocumentHead
        title="Blog & Panduan Digitalisasi Bisnis"
        description="Panduan praktis untuk pemilik usaha yang sedang merencanakan website atau aplikasi."
      />
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF7F2] py-16">
        <EditorialWaveBackdrop opacity={0.55} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Wawasan &amp; Edukasi</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-5xl">
            Panduan Digital untuk <span className="text-brand-700">Bisnis Anda</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Tips sederhana untuk membantu Anda merencanakan website, aplikasi, dan kebutuhan digital usaha.
          </p>
          <div className="relative mt-6 max-w-md">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              aria-label="Cari artikel"
              placeholder="Cari artikel..."
              className="w-full rounded-full border border-slate-300 bg-white py-3 pl-11 pr-5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          {categories.length > 0 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-2 no-scrollbar" aria-label="Filter kategori artikel">
              {['all', ...categories].map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                  className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                    category === item
                      ? 'border-brand-700 bg-brand-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300'
                  }`}
                >
                  {item === 'all' ? 'Semua Kategori' : item}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {loading ? (
          <div className="grid gap-6 md:grid-cols-3" aria-label="Memuat artikel">
            {[1, 2, 3].map((item) => <div key={item} className="card h-80 animate-pulse bg-slate-100" />)}
          </div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-800">
            {error}
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Belum ada artikel di kategori ini</h2>
            <p className="mt-1 text-sm text-slate-600">
              {search ? 'Coba kata kunci lain atau lihat semua artikel.' : 'Artikel baru akan ditampilkan di sini.'}
            </p>
            {(search || category !== 'all') && (
              <button
                type="button"
                onClick={() => { setSearch(''); setCategory('all'); }}
                className="btn-secondary mt-4"
              >
                Tampilkan Semua Artikel
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visiblePosts.map((post) => (
              <Link key={post.id} to={`/blog/${post.slug}`} className="card group flex flex-col overflow-hidden transition hover:border-brand-300 hover:shadow-md">
                <div className="flex aspect-[16/10] items-center justify-center overflow-hidden bg-slate-100">
                  {post.cover_image ? (
                    <img src={post.cover_image} alt={post.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                  ) : (
                    <BookOpen aria-hidden="true" className="h-10 w-10 text-slate-300" />
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                      <span className="font-bold text-brand-700">{post.category}</span>
                      <span className="inline-flex shrink-0 items-center gap-1">
                        <Clock aria-hidden="true" className="h-3.5 w-3.5" /> {post.reading_minutes} menit
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-extrabold text-slate-900 group-hover:text-brand-700">{post.title}</h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{post.excerpt}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>{formatDateID(post.published_at)}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-brand-700">
                      Baca Artikel <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
