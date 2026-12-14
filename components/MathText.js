'use client';

import katex from 'katex';

// Splits text into plain parts and math parts.
//   $...$   inline math      $$...$$   display math
// A "$" followed by a space, or a closing "$" followed by a digit, is treated
// as a normal dollar sign, so "costs $5 and $10" is not turned into math.
const MATH = /(\$\$[\s\S]+?\$\$|\$(?=\S)[^$\n]*?\S\$(?!\d))/g;

function render(tex, display) {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', trust: false });
  } catch {
    return null;
  }
}

export default function MathText({ text = '' }) {
  const parts = String(text ?? '').split(MATH);
  const bn = /[\u0980-\u09FF]/.test(String(text ?? ''));
  return (
    <span className={bn ? 'bn-text' : undefined}>
      {parts.map((part, i) => {
        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          const html = render(part.slice(2, -2), true);
          return html ? <span key={i} dangerouslySetInnerHTML={{ __html: html }} /> : <span key={i}>{part}</span>;
        }
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          const html = render(part.slice(1, -1), false);
          return html ? <span key={i} dangerouslySetInnerHTML={{ __html: html }} /> : <span key={i}>{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}
