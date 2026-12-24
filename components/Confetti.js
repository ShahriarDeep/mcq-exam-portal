'use client';

import { useEffect, useState } from 'react';

const COLORS = ['#1b4d3e', '#2e735c', '#4fa88b', '#c26d27', '#e0914c', '#1b6e4a'];

// A short burst of confetti for a passing result. Skipped when motion is reduced.
export default function Confetti({ count = 44 }) {
  const [pieces, setPieces] = useState([]);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    setPieces(Array.from({ length: count }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.55,
      dur: 2.3 + Math.random() * 1.7,
      size: 6 + Math.random() * 6,
      rot: Math.random() * 360,
      drift: (Math.random() - 0.5) * 150,
      color: COLORS[i % COLORS.length],
      round: i % 3 === 0,
    })));
    const t = setTimeout(() => setPieces([]), 5000);
    return () => clearTimeout(t);
  }, [count]);

  if (!pieces.length) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p) => (
        <i
          key={p.id}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 1.6,
            background: p.color,
            borderRadius: p.round ? '50%' : '2px',
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            '--drift': `${p.drift}px`,
            '--rot': `${p.rot}deg`,
          }}
        />
      ))}
    </div>
  );
}
