'use client';

import { useEffect, useState } from 'react';

const COLORS = ['#6254f0', '#8b5cf6', '#0f9d6b', '#f2b84b', '#ff6b81', '#38bdf8'];

// A short burst of confetti for a passing result. Skipped when motion is reduced.
export default function Confetti({ count = 46 }) {
  const [pieces, setPieces] = useState([]);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    setPieces(Array.from({ length: count }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      dur: 2.4 + Math.random() * 1.8,
      size: 6 + Math.random() * 7,
      rot: Math.random() * 360,
      drift: (Math.random() - 0.5) * 160,
      color: COLORS[i % COLORS.length],
      round: i % 3 === 0,
    })));
    const t = setTimeout(() => setPieces([]), 5200);
    return () => clearTimeout(t);
  }, [count]);

  if (!pieces.length) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p) => (
        <i
          key={p.id}
          style={{
            left: `${p.left}%`, width: p.size, height: p.round ? p.size : p.size * 1.6, background: p.color,
            borderRadius: p.round ? '50%' : '2px', animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
            '--drift': `${p.drift}px`, '--rot': `${p.rot}deg`,
          }}
        />
      ))}
    </div>
  );
}
