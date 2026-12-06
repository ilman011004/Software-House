import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';

function plainText(children) {
  if (Array.isArray(children)) return children.map(plainText).join('');
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  return '';
}

export function getMarkdownHeadings(content) {
  return String(content || '')
    .split(/\r?\n/)
    .map((line) => line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/))
    .filter(Boolean)
    .map((match) => {
      const title = match[2].replace(/[*_`]/g, '').trim();
      const id = title
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '');
      return { title, id, level: match[1].length };
    });
}

export function MarkdownContent({ content, showToc = false }) {
  const headings = getMarkdownHeadings(content);
  const wordCount = String(content || '').trim().split(/\s+/).filter(Boolean).length;
  const shouldShowToc = showToc && wordCount > 500 && headings.length >= 3;

  return (
    <div className="markdown-content mx-auto max-w-[70ch] text-[16px] leading-[1.85] text-slate-700 sm:text-[17px]">
      {shouldShowToc && (
        <nav aria-label="Daftar isi artikel" className="mb-8 rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <h2 className="text-sm font-bold text-slate-900">Daftar Isi</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
            {headings.map((heading) => (
              <li key={heading.id} className={heading.level === 3 ? 'ml-4' : ''}>
                <a className="text-brand-700 hover:underline" href={`#${heading.id}`}>{heading.title}</a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, rehypeSanitize]}
        components={{
          h1: ({ children }) => <h2 className="mb-4 mt-10 text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-3xl">{children}</h2>,
          h2: ({ children }) => {
            const title = plainText(children);
            const id = getMarkdownHeadings(`## ${title}`)[0]?.id;
            return <h2 id={id} className="mb-3 mt-10 scroll-mt-24 text-xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-2xl">{children}</h2>;
          },
          h3: ({ children }) => {
            const title = plainText(children);
            const id = getMarkdownHeadings(`### ${title}`)[0]?.id;
            return <h3 id={id} className="mb-2 mt-7 scroll-mt-24 text-lg font-bold leading-snug text-slate-900 sm:text-xl">{children}</h3>;
          },
          p: ({ children }) => <p className="my-5">{children}</p>,
          strong: ({ children }) => <strong className="font-bold text-slate-900">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="my-5 list-disc space-y-2 pl-6">{children}</ul>,
          ol: ({ children }) => <ol className="my-5 list-decimal space-y-2 pl-6">{children}</ol>,
          li: ({ children }) => <li className="pl-1">{children}</li>,
          blockquote: ({ children }) => <blockquote className="my-6 border-l-4 border-brand-300 bg-brand-50/60 px-5 py-3 text-slate-700">{children}</blockquote>,
          a: ({ href, children }) => {
            const external = /^https?:\/\//i.test(href || '');
            return (
              <a
                href={href}
                className="font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:text-brand-900"
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt }) => <img src={src} alt={alt || ''} loading="lazy" className="my-7 h-auto max-h-[34rem] w-full rounded-2xl object-cover" />,
          table: ({ children }) => <table className="my-6 w-full min-w-[32rem] border-collapse text-left text-sm">{children}</table>,
          th: ({ children }) => <th className="border border-slate-300 bg-slate-100 px-3 py-2 font-bold text-slate-900">{children}</th>,
          td: ({ children }) => <td className="border border-slate-200 px-3 py-2 align-top">{children}</td>,
          pre: ({ children }) => <pre className="my-6 overflow-x-auto rounded-xl bg-slate-950 p-4 text-sm text-slate-100">{children}</pre>,
          code: ({ children, className }) => (
            <code className={className || 'rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] text-slate-900'}>
              {children}
            </code>
          ),
          hr: () => <hr className="my-8 border-slate-200" />,
        }}
      >
        {String(content || '')}
      </ReactMarkdown>
    </div>
  );
}
