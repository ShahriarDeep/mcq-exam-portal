'use client';

import { useEffect, useState } from 'react';

// Counts a number up from 0 when it appears. Respects "reduce motion".
export default function CountUp({ value = 0, duration = 1100, decimals = 2 }) {
  const target = Number(value) || 0;
  const [n, setN] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(target); return undefined; }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setN(target * (1 - Math.pow(1 - t, 3))); // ease out
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  const f = 10 ** decimals;
  return <>{Math.round(n * f) / f}</>;
}
