'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import MathText from '@/components/MathText';

const WORDS = ['exam', 'quiz', 'mock test', 'পরীক্ষা'];

const QUOTES = [
  { t: 'I have no special talent. I am only passionately curious.', by: 'Albert Einstein' },
  { t: 'Education is the most powerful weapon which you can use to change the world.', by: 'Nelson Mandela' },
  { t: 'Genius is one percent inspiration and ninety-nine percent perspiration.', by: 'Thomas Edison' },
  { t: 'It does not matter how slowly you go as long as you do not stop.', by: 'Confucius' },
  { t: "You miss 100% of the shots you don't take.", by: 'Wayne Gretzky' },
  { t: 'Dream is not that which you see while sleeping; it is that which does not let you sleep.', by: 'A. P. J. Abdul Kalam' },
  { t: 'বল বীর — বল উন্নত মম শির!', by: 'কাজী নজরুল ইসলাম' },
  { t: 'আমি হব সকাল বেলার পাখি, সবার আগে কুসুম বাগে উঠব আমি ডাকি।', by: 'কাজী নজরুল ইসলাম' },
  { t: 'যদি তোর ডাক শুনে কেউ না আসে, তবে একলা চলো রে।', by: 'রবীন্দ্রনাথ ঠাকুর' },
  { t: 'পরিশ্রম সৌভাগ্যের জননী।', by: 'প্রবাদ' },
];

const TOPICS = ['Physics', 'Chemistry', 'Biology', 'English', 'Mathematics', 'বাংলা', 'গণিত', 'জীববিজ্ঞান', 'General Knowledge', 'Medical', 'Engineering', 'Varsity', 'ইংরেজি', 'সাধারণ জ্ঞান'];

const STEPS = [
  { n: '01', t: 'Get your code', d: 'Your teacher gives you a short exam code. Type it above and you are in.', c: 'bg-accent2' },
  { n: '02', t: 'Take the exam', d: 'One question at a time. Choose, save, move on. Skip and come back if you need to.', c: 'bg-teal' },
  { n: '03', t: 'See your result', d: 'Your marks appear straight away. Download a clean PDF for your records.', c: 'bg-tint' },
];

const TIPS = [
  'Charge your phone or keep a charger near.',
  'Find a quiet place with a steady connection.',
  'Close other apps so nothing interrupts you.',
  'Keep a pen and paper ready for working.',
];

const FAQ = [
  { q: 'Where do I get the exam code?', a: 'From your teacher. It is private, so only students who have it can open the exam.' },
  { q: 'Can I pause the exam?', a: 'No. The clock keeps running once you start, and the exam submits itself when time is up.' },
  { q: 'What if my internet drops?', a: 'Answers you already saved are kept. Reconnect quickly and open the page again; the timer does not stop.' },
  { q: 'Do I have to watch the timer?', a: 'No. On the start screen you can choose to hide it. If you hide it there, it stays hidden for the whole exam.' },
  { q: 'Will I see my answers afterwards?', a: 'If your teacher allows it, you can review every question after submitting. You can always download your result as a PDF.' },
];

export function RotatingWord() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    const id = setInterval(() => setI((v) => (v + 1) % WORDS.length), 2300);
    return () => clearInterval(id);
  }, [reduce]);
  return (
    <span className="block h-[1.2em] overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={i}
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.32, ease: 'easeOut' }}
          className="font-serif italic font-normal text-accent"
        >
          {WORDS[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function QuoteCard() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(null);
  useEffect(() => {
    setI(Math.floor(Math.random() * QUOTES.length));
    if (reduce) return undefined;
    const id = setInterval(() => setI((v) => (v + 1 + Math.floor(Math.random() * (QUOTES.length - 1))) % QUOTES.length), 6500);
    return () => clearInterval(id);
  }, [reduce]);
  return (
    <figure className="relative m-0 mt-9 max-w-xl rounded-2xl border border-edge bg-surface px-5 pb-4 pt-6 shadow-[var(--shadow)]">
      <span aria-hidden="true" className="absolute -top-4 left-4 grid h-8 w-8 place-items-center rounded-lg border border-edge bg-accent2 font-serif text-2xl leading-none text-on">“</span>
      <div className="min-h-[4.6rem]">
        <AnimatePresence mode="wait" initial={false}>
          {i !== null && (
            <motion.blockquote
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="m-0 text-base font-semibold leading-relaxed text-ink"
            >
              {QUOTES[i].t}
              <footer className="quote-by">&mdash; {QUOTES[i].by}</footer>
            </motion.blockquote>
          )}
        </AnimatePresence>
      </div>
    </figure>
  );
}

export function Marquee() {
  const items = [...TOPICS, ...TOPICS];
  const colors = ['bg-accent2', 'bg-surface', 'bg-teal', 'bg-tint'];
  return (
    <div className="overflow-hidden border-y-2 border-edge bg-ink py-3" aria-hidden="true">
      <div className="flex w-max animate-[marquee_38s_linear_infinite] gap-3 hover:[animation-play-state:paused]">
        {items.map((t, k) => (
          <span key={k} className={`whitespace-nowrap rounded-full border border-edge px-4 py-1 font-display text-sm font-extrabold text-on ${colors[k % colors.length]}`}>{t}</span>
        ))}
      </div>
    </div>
  );
}

const reveal = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-40px' }, transition: { duration: 0.45, ease: 'easeOut' } };

export function Section({ eyebrow, title, children }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:py-20">
      <motion.div {...reveal} className="mb-8 max-w-2xl">
        <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[.16em] text-accent">{eyebrow}</p>
        <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-5xl">{title}</h2>
      </motion.div>
      {children}
    </section>
  );
}

export function Steps() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {STEPS.map((s, k) => (
        <motion.div key={s.n} {...reveal} transition={{ ...reveal.transition, delay: k * 0.08 }}
          className={`rounded-2xl border border-edge ${s.c} p-6 shadow-[var(--shadow)] text-on`}>
          <span className="font-display text-5xl font-extrabold">{s.n}</span>
          <h3 className="mt-3 font-display text-xl font-extrabold">{s.t}</h3>
          <p className="mt-2 text-[.95rem] font-medium leading-relaxed">{s.d}</p>
        </motion.div>
      ))}
    </div>
  );
}

export function Features() {
  const card = 'rounded-2xl border border-edge p-5 shadow-[var(--shadow)] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5';
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <motion.div {...reveal} className={`${card} bg-surface md:col-span-2`}>
        <h3 className="font-display text-xl font-extrabold">Bengali and English, side by side</h3>
        <p className="mt-1 text-sm text-muted">Questions number themselves in the language they are written in.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-edge bg-tint p-3">
            <p className="font-display text-sm font-bold">১. পানির রাসায়নিক সংকেত কী?</p>
            <p className="mt-1 text-sm">ক) H₂O &nbsp; খ) CO₂ &nbsp; গ) NaCl &nbsp; ঘ) O₂</p>
          </div>
          <div className="rounded-xl border border-edge bg-surface2 p-3">
            <p className="font-display text-sm font-bold">2. Which gas do plants absorb?</p>
            <p className="mt-1 text-sm">A) Carbon dioxide &nbsp; B) Helium &nbsp; C) Neon &nbsp; D) Argon</p>
          </div>
        </div>
      </motion.div>
      <motion.div {...reveal} className={`${card} bg-accent2 text-on`}>
        <h3 className="font-display text-xl font-extrabold">Maths that looks right</h3>
        <p className="mt-1 text-sm">Roots, powers and fractions are typeset properly.</p>
        <div className="mt-4 rounded-xl border border-edge bg-surface p-3 text-lg text-ink">
          <MathText text={'$\\sqrt[3]{27}=3,\\quad \\frac{a}{b}+x^{2}$'} />
        </div>
      </motion.div>
      <motion.div {...reveal} className={`${card} bg-surface`}>
        <h3 className="font-display text-xl font-extrabold">Private by code</h3>
        <p className="mt-1 text-sm text-muted">Only students with your code can open an exam.</p>
        <p className="mt-4 inline-block rounded-lg border border-edge bg-ink px-3 py-1.5 font-mono text-lg font-bold tracking-[.2em] text-bg">K7M2QX</p>
      </motion.div>
      <motion.div {...reveal} className={`${card} bg-surface`}>
        <h3 className="font-display text-xl font-extrabold">Results in seconds</h3>
        <p className="mt-1 text-sm text-muted">Marks, a score ring and a PDF you can keep.</p>
        <div className="mt-4 h-4 overflow-hidden rounded-full border border-edge bg-surface2"><div className="h-full w-[86%] bg-teal" /></div>
        <p className="mt-1 text-right font-display text-sm font-extrabold">86%</p>
      </motion.div>
      <motion.div {...reveal} className={`${card} bg-tint`}>
        <h3 className="font-display text-xl font-extrabold">Made for phones</h3>
        <p className="mt-1 text-sm">Big buttons, light and dark modes, and a timer you can hide.</p>
      </motion.div>
    </div>
  );
}

export function Tips() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {TIPS.map((t, k) => (
        <motion.div key={t} {...reveal} transition={{ ...reveal.transition, delay: k * 0.05 }}
          className="flex items-center gap-3 rounded-xl border border-edge bg-surface p-4 shadow-[var(--shadow-sm)]">
          <span className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-edge bg-teal font-display font-extrabold text-on">✓</span>
          <span className="font-medium">{t}</span>
        </motion.div>
      ))}
    </div>
  );
}

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="grid gap-3">
      {FAQ.map((f, k) => (
        <div key={f.q} className="overflow-hidden rounded-xl border border-edge bg-surface shadow-[var(--shadow-sm)]">
          <button type="button" onClick={() => setOpen(open === k ? -1 : k)} aria-expanded={open === k}
            className="flex w-full items-center justify-between gap-4 bg-transparent p-4 text-left font-display text-base font-extrabold text-ink">
            {f.q}
            <span className={`grid h-7 w-7 flex-none place-items-center rounded-md border border-edge bg-accent2 text-on transition-transform ${open === k ? 'rotate-45' : ''}`}>+</span>
          </button>
          <AnimatePresence initial={false}>
            {open === k && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }}>
                <p className="px-4 pb-4 text-[.95rem] leading-relaxed text-muted">{f.a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
