'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { letterFor, numberFor } from '@/lib/numerals';

const ORDER = ['auto', 'bn', 'en'];
const Ctx = createContext({
  mode: 'auto', cycle: () => {},
  num: (n) => String(n), letter: (i) => 'ABCDEFGH'[i] ?? '',
});

export function NumberingProvider({ children }) {
  const [mode, setMode] = useState('auto');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('numbering');
      if (ORDER.includes(saved)) setMode(saved);
    } catch { /* ignore */ }
  }, []);

  const cycle = useCallback(() => {
    setMode((m) => {
      const next = ORDER[(ORDER.indexOf(m) + 1) % ORDER.length];
      try { localStorage.setItem('numbering', next); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const value = useMemo(() => ({
    mode,
    cycle,
    num: (n, text) => numberFor(mode, n, text),
    letter: (i, text) => letterFor(mode, i, text),
  }), [mode, cycle]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useNumbering = () => useContext(Ctx);
