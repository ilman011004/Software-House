import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, User } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID } from '../../lib/format';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { MarkdownContent } from '../../components/ui/MarkdownContent';

export function BlogDetailPage() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);

  useEffect(() => {
    api.get(`/api/content/blog/${slug}`).then((d) => setPost(d.post)).catch(() => {});
  }, [slug]);

  if (!post) {
    return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-slate-500">Memuat artikel...</div>;
  }

  return (
    <>
      <DocumentHead title={post.seo_title || post.title} description={post.seo_description || post.excerpt} />
      <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Link to="/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Semua Artikel
        </Link>

        <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500">
          <span className="rounded-full bg-brand-50 px-3 py-1 font-bold text-brand-700">{post.category}</span>
          <span className="inline-flex items-center gap-1"><User className="h-3.5 w-3.5" />{post.author_name}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{post.reading_minutes} menit baca</span>
          <span>{formatDateID(post.published_at)}</span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{post.title}</h1>
        <p className="mt-3 text-lg text-slate-600">{post.excerpt}</p>

        {post.cover_image && (
          <img src={post.cover_image} alt={post.title} className="mt-8 w-full rounded-2xl border border-slate-200 object-cover max-h-96" />
        )}

        <div className="mt-8">
          <MarkdownContent content={post.content} />
        </div>

        <div className="mt-10 rounded-2xl border border-brand-200 bg-brand-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-brand-950">Butuh estimasi untuk proyek bisnis Anda?</h3>
            <p className="text-xs text-brand-800 mt-1">Gunakan kalkulator brief otomatis kami gratis tanpa komitmen.</p>
          </div>
          <Link to="/pesan" className="btn-primary shrink-0">Pesan &amp; Konsultasi</Link>
        </div>
      </article>
    </>
  );
}
