'use client';

import { useEffect } from 'react';

// Cursor spotlight on cards: sets --mx / --my on the card under the pointer.
export default function Effects() {
  useEffect(() => {
    const move = (e) => {
      const card = e.target.closest?.('.exam-card, .admin-card, .stat, .card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    document.addEventListener('pointermove', move, { passive: true });
    return () => document.removeEventListener('pointermove', move);
  }, []);
  return null;
}
