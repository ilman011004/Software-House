/**
 * Lightweight, XSS-safe Markdown renderer untuk artikel blog & panduan
 * Mendukung heading (##, ###), bold (**teks**), daftar angka (1.), daftar bullet (- / *), dan paragraf.
 */
function renderInlineBold(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function MarkdownContent({ content }) {
  const blocks = String(content || '')
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-4 text-base leading-relaxed text-slate-700">
      {blocks.map((block, idx) => {
        if (block.startsWith('### ')) {
          return (
            <h3 key={idx} className="pt-3 text-xl font-extrabold tracking-tight text-slate-900">
              {block.slice(4)}
            </h3>
          );
        }
        if (block.startsWith('## ')) {
          return (
            <h2 key={idx} className="pt-4 text-2xl font-extrabold tracking-tight text-slate-900">
              {block.slice(3)}
            </h2>
          );
        }

        const lines = block.split('\n').map((l) => l.trim());
        const isOrdered = lines.every((l) => /^\d+\.\s+/.test(l));
        const isUnordered = lines.every((l) => /^[-*•]\s+/.test(l));

        if (isOrdered) {
          return (
            <ol key={idx} className="list-decimal space-y-2 pl-6 text-slate-700">
              {lines.map((line, li) => (
                <li key={li} className="pl-1">
                  {renderInlineBold(line.replace(/^\d+\.\s+/, ''))}
                </li>
              ))}
            </ol>
          );
        }

        if (isUnordered) {
          return (
            <ul key={idx} className="list-disc space-y-2 pl-6 text-slate-700">
              {lines.map((line, li) => (
                <li key={li} className="pl-1">
                  {renderInlineBold(line.replace(/^[-*•]\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={idx} className="leading-relaxed">
            {renderInlineBold(block)}
          </p>
        );
      })}
    </div>
  );
}
