'use client';

import { memo, useMemo } from 'react';
import katex from 'katex';
import { splitAutoMath } from '@/lib/auto-math';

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

function MathText({ text = '' }) {
  const { pieces, bn } = useMemo(() => {
    const src = String(text ?? '');
    const list = [];
    for (const part of src.split(MATH)) {
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) list.push({ m: part.slice(2, -2), display: true });
      else if (part.startsWith('$') && part.endsWith('$') && part.length > 2) list.push({ m: part.slice(1, -1) });
      else for (const p of splitAutoMath(part)) list.push(p);
    }
    return { pieces: list, bn: /[\u0980-\u09FF]/.test(src) };
  }, [text]);
  return (
    <span className={bn ? 'bn-text' : undefined}>
      {pieces.map((p, i) => {
        if (p.m !== undefined) {
          const html = render(p.m, !!p.display);
          if (html) return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
          return <span key={i}>{p.m}</span>;
        }
        return <span key={i}>{p.t}</span>;
      })}
    </span>
  );
}

export default memo(MathText);
