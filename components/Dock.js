'use client';

import { useEffect, useState } from 'react';
import { useNumbering } from '@/components/NumberingProvider';

const LABEL = { auto: 'অ/A', bn: 'অ', en: 'A' };
const TITLE = {
  auto: 'Numbering: automatic (follows the question language)',
  bn: 'Numbering: Bengali (১, ২, ৩ and ক, খ, গ)',
  en: 'Numbering: English (1, 2, 3 and A, B, C)',
};

// Small pair of buttons: numbering style and light / dark theme.
export default function Dock({ full = false }) {
  const { mode, cycle } = useNumbering();
  const [theme, setTheme] = useState('light');
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    setZoom(Number(document.documentElement.style.getPropertyValue('--zoom')) || 1);
  }, []);

  function cycleZoom() {
    const next = zoom >= 1.3 ? 1 : zoom >= 1.15 ? 1.3 : 1.15;
    document.documentElement.style.setProperty('--zoom', String(next));
    try { localStorage.setItem('zoom', String(next)); } catch { /* ignore */ }
    setZoom(next);
  }

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* ignore */ }
    setTheme(next);
  }

  return (
    <div className="dock">
      {full && (
        <>
          <button type="button" className="dock-btn" onClick={cycle} title={TITLE[mode]} aria-label={TITLE[mode]}>
            {LABEL[mode]}
          </button>
          <button type="button" className="dock-btn" onClick={cycleZoom} title="Text size" aria-label="Change text size">
            {zoom > 1.2 ? 'A⁺⁺' : zoom > 1 ? 'A⁺' : 'A'}
          </button>
        </>
      )}
      <button
        type="button" className="dock-btn" onClick={toggleTheme}
        title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {theme === 'dark' ? '☀' : '☾'}
      </button>
    </div>
  );
}
