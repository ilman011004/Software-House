import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock, User, Share2, Check, BookOpen } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID } from '../../lib/format';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { MarkdownContent } from '../../components/ui/MarkdownContent';

function dateKey(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

export function BlogDetailPage() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState('');
  const [shareMessage, setShareMessage] = useState('');

  useEffect(() => {
    let active = true;
    setPost(null);
    setError('');
    setShareMessage('');

    api.get(`/api/content/blog/${slug}`)
      .then((data) => {
        if (active) setPost(data.post);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Artikel tidak dapat dimuat.');
      });

    api.get('/api/content/blog')
      .then((data) => {
        if (active) setPosts(data.posts || []);
      })
      .catch(() => {
        if (active) setPosts([]);
      });

    return () => { active = false; };
  }, [slug]);

  const relatedPosts = useMemo(() => {
    if (!post) return [];
    const others = posts.filter((item) => item.slug !== post.slug);
    const sameCategory = others.filter((item) => item.category === post.category);
    return (sameCategory.length ? sameCategory : others).slice(0, 3);
  }, [post, posts]);

  const shareArticle = async () => {
    const shareData = { title: post.title, text: post.excerpt, url: window.location.href };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        setShareMessage('Artikel siap dibagikan.');
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareData.url);
      setShareMessage('Tautan artikel disalin.');
    } catch {
      setShareMessage('Fitur berbagi tidak tersedia di perangkat ini.');
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p role="alert" className="text-slate-600">{error}</p>
        <Link to="/blog" className="btn-secondary mt-4">Kembali ke Blog</Link>
      </div>
    );
  }

  if (!post) {
    return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-slate-500">Memuat artikel...</div>;
  }

  const tags = Array.isArray(post.tags) ? post.tags : [];
  const hasUpdated = post.updated_at && dateKey(post.updated_at) !== dateKey(post.published_at);

  return (
    <>
      <DocumentHead title={post.seo_title || post.title} description={post.seo_description || post.excerpt} />
      <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <Link to="/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Semua Artikel
        </Link>

        <header className="mx-auto mt-7 max-w-[70ch]">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <span className="rounded-full bg-brand-50 px-3 py-1 font-bold text-brand-700">{post.category}</span>
            <span className="inline-flex items-center gap-1"><User aria-hidden="true" className="h-3.5 w-3.5" />{post.author_name}</span>
            <span className="inline-flex items-center gap-1"><Clock aria-hidden="true" className="h-3.5 w-3.5" />{post.reading_minutes} menit baca</span>
          </div>

          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl">{post.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">{post.excerpt}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>Terbit: {formatDateID(post.published_at)}</span>
            {hasUpdated && <span>Diperbarui: {formatDateID(post.updated_at)}</span>}
          </div>

          {tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Tag artikel">
              {tags.map((tag) => (
                <span key={tag} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">{tag}</span>
              ))}
            </div>
          )}

          <div className="mt-5 flex items-center gap-3">
            <button type="button" onClick={shareArticle} className="btn-secondary px-3.5 py-2 text-xs">
              <Share2 className="h-3.5 w-3.5" /> Bagikan Artikel
            </button>
            {shareMessage && <span aria-live="polite" className="text-xs text-slate-500">{shareMessage}</span>}
          </div>
        </header>

        {post.cover_image ? (
          <img src={post.cover_image} alt={post.title} className="mt-8 max-h-[28rem] w-full rounded-2xl border border-slate-200 object-cover" />
        ) : (
          <div className="mt-8 flex h-56 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-slate-400">
            <BookOpen aria-hidden="true" className="h-10 w-10" />
          </div>
        )}

        <div className="mt-8">
          <MarkdownContent content={post.content} showToc />
        </div>

        {relatedPosts.length > 0 && (
          <section aria-labelledby="related-posts-heading" className="mt-12 border-t border-slate-200 pt-8">
            <h2 id="related-posts-heading" className="text-xl font-extrabold text-slate-900">Artikel Terkait</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {relatedPosts.map((item) => (
                <Link key={item.id} to={`/blog/${item.slug}`} className="card p-4 transition hover:border-brand-300 hover:shadow-md">
                  <p className="text-xs font-bold text-brand-700">{item.category}</p>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{item.title}</h3>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                    Baca artikel <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 flex flex-col gap-4 rounded-2xl border border-brand-200 bg-brand-50 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-brand-950">Butuh estimasi untuk proyek bisnis Anda?</h2>
            <p className="mt-1 text-sm text-brand-800">Ceritakan kebutuhan Anda untuk mendapat arahan dan estimasi awal.</p>
          </div>
          <Link to="/pesan" className="btn-primary shrink-0">Pesan &amp; Konsultasi</Link>
        </div>
      </article>
    </>
  );
}
