import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Clock, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID } from '../../lib/format';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EditorialWaveBackdrop } from '../../components/motion/EditorialWaveBackdrop';

export function BlogPage() {
  const [posts, setPosts] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    api.get(`/api/content/blog${q}`).then((d) => setPosts(d.posts || []));
  }, [search]);

  return (
    <>
      <DocumentHead
        title="Blog & Panduan Digitalisasi Bisnis"
        description="Artikel edukatif tentang biaya pembuatan website UMKM, panduan MVP startup non-teknis, dan keamanan data UU PDP untuk perusahaan."
      />
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAF7F2] py-16">
        <EditorialWaveBackdrop opacity={0.55} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Wawasan &amp; Edukasi</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1F1610] sm:text-5xl">
            Blog &amp; <span className="text-brand-700">Panduan Digital</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Panduan praktis bagi pemilik UMKM, founder startup, dan tim IT dalam merencanakan proyek digital tanpa risiko.
          </p>
          <div className="relative mt-6 max-w-md">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              placeholder="Cari artikel (misal: UMKM, MVP, UU PDP)..."
              className="w-full rounded-full border border-slate-300 bg-white py-3 pl-11 pr-5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {posts.map((post) => (
            <Link key={post.id} to={`/blog/${post.slug}`} className="card group flex flex-col overflow-hidden hover:border-brand-300 hover:shadow-md transition">
              <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                {post.cover_image && (
                  <img src={post.cover_image} alt={post.title} className="h-full w-full object-cover transition group-hover:scale-105" />
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-bold text-brand-700">{post.category}</span>
                    <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{post.reading_minutes} mnt</span>
                  </div>
                  <h2 className="mt-2 text-lg font-extrabold text-slate-900 group-hover:text-brand-700">{post.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-600">{post.excerpt}</p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{formatDateID(post.published_at)}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-brand-700">Baca <ArrowRight className="h-3.5 w-3.5" /></span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
