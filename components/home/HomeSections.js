'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import MathText from '@/components/MathText';

const WORDS = ['exam', 'quiz', 'mock test', 'পরীক্ষা'];

const QUOTES = [
  { t: 'I have no special talent. I am only passionately curious.', by: 'Albert Einstein' },
  { t: 'Education is the most powerful weapon which you can use to change the world.', by: 'Nelson Mandela' },
  { t: 'It does not matter how slowly you go as long as you do not stop.', by: 'Confucius' },
  { t: 'Dream is not that which you see while sleeping; it is that which does not let you sleep.', by: 'A. P. J. Abdul Kalam' },
  { t: 'বল বীর — বল উন্নত মম শির!', by: 'কাজী নজরুল ইসলাম' },
  { t: 'যদি তোর ডাক শুনে কেউ না আসে, তবে একলা চলো রে।', by: 'রবীন্দ্রনাথ ঠাকুর' },
  { t: 'পরিশ্রম সৌভাগ্যের জননী।', by: 'প্রবাদ' },
];

const TOPICS = [
  'Physics', 'Chemistry', 'Biology', 'Mathematics', 'English',
  'বাংলা', 'গণিত', 'পদার্থবিজ্ঞান', 'রসায়ন', 'জীববিজ্ঞান',
  'Medical', 'Engineering', 'Varsity', 'General Knowledge',
];

const STEPS = [
  {
    n: '01',
    t: 'Enter your code',
    d: 'Open a private exam with your instructor’s code or direct QR link. Zero account friction.',
  },
  {
    n: '02',
    t: 'Answer in focus mode',
    d: 'Navigate via the left question rail or keyboard shortcuts (1–4, Enter) with server-synced timing.',
  },
  {
    n: '03',
    t: 'Download Unicode PDF',
    d: 'Get instant marks, negative-marking breakdown, and a crisp English/Bengali/LaTeX PDF sheet.',
  },
];

const TIPS = [
  'Keep your device charged or plugged in.',
  'Use a quiet space with a stable internet connection.',
  'Close extra tabs — tab switches are logged when proctoring is active.',
  'Keep rough paper ready for calculations.',
];

const FAQ = [
  {
    q: 'Where do I get the exam code?',
    a: 'Your teacher or organizer shares a private code or direct link. Only students with that code can open private exams.',
  },
  {
    q: 'Can I pause the timer once I start?',
    a: 'No. The timer is enforced on the server, continues across refreshes, and auto-submits when time runs out.',
  },
  {
    q: 'What if my internet disconnects briefly?',
    a: 'Already saved answers remain stored on the server, and any pending answer retries automatically when you reconnect.',
  },
  {
    q: 'Can I hide the countdown timer?',
    a: 'Yes. You can toggle timer and counter visibility on the briefing screen before starting.',
  },
  {
    q: 'Will I see the correct answers afterward?',
    a: 'If your instructor enables answer review, every question is shown after submission and included in your PDF.',
  },
];

const SPECIMEN = {
  en: {
    tag: 'LIVE PREVIEW · ALGEBRA',
    q: 'If $x^2 - 5x + 6 = 0$, what is the sum of the roots?',
    options: ['$-5$', '$5$', '$6$', '$-6$'],
    answer: 1,
    letters: ['A', 'B', 'C', 'D'],
    note: 'Select an option to test the workspace interaction.',
    rightNote: 'Correct — by Vieta’s formulas, $r_1 + r_2 = -b/a = 5$.',
    wrongNote: 'Incorrect — hint: use $r_1 + r_2 = -b/a$.',
  },
  bn: {
    tag: 'লাইভ প্রিভিউ · গণিত',
    q: 'কোন মানটি $\\sqrt[3]{27} + x = 7$ সমীকরণের সঠিক সমাধান?',
    options: ['$x = 2$', '$x = 3$', '$x = 4$', '$x = 5$'],
    answer: 2,
    letters: ['ক', 'খ', 'গ', 'ঘ'],
    note: 'প্রশ্নের অভিজ্ঞতা দেখতে একটি অপশন নির্বাচন করুন।',
    rightNote: 'সঠিক! $\\sqrt[3]{27} = 3$, তাই $x = 7 - 3 = 4$।',
    wrongNote: 'আবার চেষ্টা করুন। ইঙ্গিত: $\\sqrt[3]{27} = 3$।',
  },
};

export function SpecimenCard() {
  const [lang, setLang] = useState('en');
  const [pick, setPick] = useState(null);
  const data = SPECIMEN[lang];

  function switchLang(next) {
    setLang(next);
    setPick(null);
  }

  return (
    <div className="specimen-card" aria-label="Interactive sample question">
      <div className="specimen-head">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--panel-dark-muted)]">
          {data.tag}
        </span>
        <div className="inline-flex rounded-md border border-[var(--panel-dark-line)] bg-[var(--panel-dark-2)] p-0.5">
          {[
            ['en', 'EN'],
            ['bn', 'বাংলা'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => switchLang(k)}
              aria-pressed={lang === k}
              className={`rounded border-0 px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
                lang === k
                  ? 'bg-accent text-white'
                  : 'bg-transparent text-[var(--panel-dark-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className={`mb-4 text-[1.06rem] font-semibold leading-relaxed text-[var(--panel-dark-ink)] ${lang === 'bn' ? 'bn-text' : ''}`}>
        <MathText text={data.q} />
      </p>

      <div className="grid gap-2">
        {data.options.map((opt, idx) => {
          const isPicked = pick === idx;
          const isRight = isPicked && idx === data.answer;
          const isWrong = isPicked && idx !== data.answer;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setPick(idx)}
              className={`specimen-opt ${isRight ? 'correct' : isWrong ? 'wrong' : isPicked ? 'picked' : ''}`}
            >
              <span className="specimen-dot">{data.letters[idx]}</span>
              <span className="flex-1">
                <MathText text={opt} />
              </span>
              {isRight && <span className="font-mono text-xs font-bold text-[#34d399]">✓</span>}
              {isWrong && <span className="font-mono text-xs font-bold text-[#f87171]">✕</span>}
            </button>
          );
        })}
      </div>

      <p className={`mt-4 border-t border-[var(--panel-dark-line)] pt-3 text-xs text-[var(--panel-dark-muted)] ${lang === 'bn' ? 'bn-text' : ''}`}>
        <MathText
          text={pick === null ? data.note : pick === data.answer ? data.rightNote : data.wrongNote}
        />
      </p>
    </div>
  );
}

export function RotatingWord() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    const id = setInterval(() => setI((v) => (v + 1) % WORDS.length), 2400);
    return () => clearInterval(id);
  }, [reduce]);
  return (
    <span className="inline-block min-w-[3.2ch] align-bottom">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={i}
          initial={{ y: '35%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-35%', opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="inline-block font-serif font-normal italic text-accent"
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
    const id = setInterval(
      () => setI((v) => (v + 1 + Math.floor(Math.random() * (QUOTES.length - 1))) % QUOTES.length),
      7000
    );
    return () => clearInterval(id);
  }, [reduce]);
  return (
    <figure className="mt-7 max-w-lg border-l-2 border-line pl-4">
      <div className="min-h-[3rem]">
        <AnimatePresence mode="wait" initial={false}>
          {i !== null && (
            <motion.blockquote
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="m-0 text-sm leading-relaxed text-muted"
            >
              “{QUOTES[i].t}”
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
  return (
    <div className="overflow-hidden border-b border-line bg-surface2 py-3" aria-hidden="true">
      <div className="flex w-max animate-[marquee_42s_linear_infinite] gap-6 hover:[animation-play-state:paused]">
        {items.map((t, k) => (
          <span
            key={k}
            className="inline-flex items-center gap-6 whitespace-nowrap font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-muted"
          >
            {t}
            <span className="h-1 w-1 bg-accent" />
          </span>
        ))}
      </div>
    </div>
  );
}

const reveal = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { duration: 0.35, ease: 'easeOut' },
};

export function Section({ eyebrow, title, children }) {
  return (
    <section className="mx-auto w-full max-w-[1240px] px-6 py-14 sm:py-20">
      <motion.div {...reveal} className="mb-8 max-w-2xl">
        <p className="eyebrow-sm">{eyebrow}</p>
        <h2 className="font-display text-2xl font-bold leading-tight tracking-[-0.025em] sm:text-4xl">
          {title}
        </h2>
      </motion.div>
      {children}
    </section>
  );
}

export function Steps() {
  return (
    <div className="grid gap-6 border-t border-line pt-8 md:grid-cols-3">
      {STEPS.map((s, k) => (
        <motion.div
          key={s.n}
          {...reveal}
          transition={{ ...reveal.transition, delay: k * 0.05 }}
          className="border-l-2 border-line pl-5"
        >
          <span className="font-mono text-2xl font-bold tracking-[-0.04em] text-accent">{s.n}</span>
          <h3 className="mt-3 font-display text-lg font-bold text-ink">{s.t}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.d}</p>
        </motion.div>
      ))}
    </div>
  );
}

export function Features() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <motion.div {...reveal} className="rounded-[var(--radius)] border border-line bg-surface p-6 shadow-[var(--shadow-sm)] md:col-span-2">
        <h3 className="font-display text-lg font-bold">Bengali &amp; English, side by side</h3>
        <p className="mt-1 text-sm text-muted">
          Automatic script detection numbers questions and options in their natural language (১, ২, ক, খ or 1, 2, A, B).
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-line bg-bg p-3.5">
            <p className="bn-text text-sm font-semibold">১. পানির রাসায়নিক সংকেত কী?</p>
            <p className="bn-text mt-1 text-xs text-muted">ক) H₂O &nbsp; খ) CO₂ &nbsp; গ) NaCl &nbsp; ঘ) O₂</p>
          </div>
          <div className="rounded-md border border-line bg-bg p-3.5">
            <p className="text-sm font-semibold">2. Which gas do plants absorb?</p>
            <p className="mt-1 text-xs text-muted">A) CO₂ &nbsp; B) Helium &nbsp; C) Neon &nbsp; D) Argon</p>
          </div>
        </div>
      </motion.div>
      <motion.div {...reveal} className="rounded-[var(--radius)] border border-line bg-surface p-6 shadow-[var(--shadow-sm)]">
        <h3 className="font-display text-lg font-bold">Vector math typesetting</h3>
        <p className="mt-1 text-sm text-muted">
          KaTeX in the browser and MathJax SVG vectors inside every generated PDF.
        </p>
        <div className="mt-4 rounded-md border border-line bg-bg p-3.5 text-base text-ink">
          <MathText text={'$\\sqrt[3]{27}=3,\\quad \\frac{a}{b}+x^{2}$'} />
        </div>
      </motion.div>
      <motion.div {...reveal} className="rounded-[var(--radius)] border border-line bg-surface p-6 shadow-[var(--shadow-sm)]">
        <h3 className="font-display text-lg font-bold">Private by code &amp; QR</h3>
        <p className="mt-1 text-sm text-muted">
          Share a 6-character code, direct link, or printable QR code with optional access pin.
        </p>
        <p className="mt-4 inline-block rounded border border-line bg-surface2 px-3 py-1.5 font-mono text-sm font-bold tracking-[0.2em] text-accent">
          K7M2QX
        </p>
      </motion.div>
      <motion.div {...reveal} className="rounded-[var(--radius)] border border-line bg-surface p-6 shadow-[var(--shadow-sm)]">
        <h3 className="font-display text-lg font-bold">Server-enforced integrity</h3>
        <p className="mt-1 text-sm text-muted">
          Atomic answer locking, per-student shuffling, live watermark, and tab-switch logging.
        </p>
      </motion.div>
      <motion.div {...reveal} className="rounded-[var(--radius)] border border-line bg-surface p-6 shadow-[var(--shadow-sm)]">
        <h3 className="font-display text-lg font-bold">Keyboard-first workspace</h3>
        <p className="mt-1 text-sm text-muted">
          Pick options with keys 1–6 and press Enter to save &amp; advance on desktop.
        </p>
      </motion.div>
    </div>
  );
}

export function Tips() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {TIPS.map((t, k) => (
        <motion.div
          key={t}
          {...reveal}
          transition={{ ...reveal.transition, delay: k * 0.04 }}
          className="flex items-center gap-3.5 rounded-[var(--radius)] border border-line bg-surface px-4 py-3.5 shadow-[var(--shadow-sm)]"
        >
          <span className="grid h-6 w-6 flex-none place-items-center rounded bg-tint font-mono text-xs font-bold text-accent">
            ✓
          </span>
          <span className="text-sm font-medium text-ink">{t}</span>
        </motion.div>
      ))}
    </div>
  );
}

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="divide-y divide-line rounded-[var(--radius)] border border-line bg-surface shadow-[var(--shadow-sm)]">
      {FAQ.map((f, k) => (
        <div key={f.q}>
          <button
            type="button"
            onClick={() => setOpen(open === k ? -1 : k)}
            aria-expanded={open === k}
            className="flex w-full items-center justify-between gap-4 border-0 bg-transparent px-5 py-4 text-left font-display text-[0.96rem] font-semibold text-ink"
          >
            {f.q}
            <span className="font-mono text-base font-bold text-accent">
              {open === k ? '−' : '+'}
            </span>
          </button>
          <AnimatePresence initial={false}>
            {open === k && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <p className="px-5 pb-4 text-sm leading-relaxed text-muted">{f.a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
