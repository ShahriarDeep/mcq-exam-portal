'use client';

// The home page. Loaded only when it is shown, so students who are in the middle of an exam
// never download the animation, 3D or marketing code.
import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { fmtNum } from '@/lib/client';
import { RotatingWord, QuoteCard, Marquee, Section, Steps, Features, Tips, Faq } from '@/components/home/HomeSections';

const Hero3D = dynamic(() => import('@/components/home/Hero3D'), { ssr: false });

export default function HomeView({ exams, onPick, onLookup, error, windowState, when }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await onLookup(code);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="home overflow-x-clip">
      <section className="relative border-b-2 border-edge">
        <div className="absolute inset-0 opacity-40 sm:opacity-100"><Hero3D /></div>
        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-24 pt-10 sm:pb-28 sm:pt-16">
          <motion.p
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
            className="mb-5 inline-block rounded-full border border-edge bg-accent2 px-3 py-1 font-mono text-xs font-bold uppercase tracking-[.14em] text-on shadow-[var(--shadow-sm)]"
          >
            Online exams &middot; অনলাইন পরীক্ষা
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.05 }}
            className="max-w-3xl font-display text-[clamp(2.5rem,9.5vw,5.6rem)] font-extrabold leading-[1.02] tracking-[-.02em]"
          >
            Take your <RotatingWord /> with confidence.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="mt-5 max-w-xl text-lg text-muted"
          >
            Enter the code your teacher gave you and begin. No sign-up, no waiting.
          </motion.p>
          <motion.form
            onSubmit={submit}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
            className="code-form mt-7"
          >
            <input
              className="code-input" value={code} maxLength={40} aria-label="Exam code" placeholder="EXAM CODE"
              autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false}
              onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/\s/g, '')); setMessage(''); }}
            />
            <button className="btn primary" type="submit" disabled={busy || !code.trim()}>{busy ? 'Checking…' : 'Start →'}</button>
          </motion.form>
          {(message || error) && <p className="notice" role="alert" style={{ maxWidth: 560 }}>{message || error}</p>}
          <QuoteCard />
        </div>
      </section>

      <Marquee />

      {exams.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-4 pt-14">
          <h2 className="mb-2 font-display text-3xl font-extrabold">Open to everyone</h2>
          <ul className="exam-cards">
            {exams.map((e, idx) => {
              const w = windowState(e);
              return (
                <li key={e.id} className="exam-card" style={{ '--i': idx }}>
                  <div>
                    <span className={'availability ' + w}>{w === 'open' ? 'Open now' : w === 'soon' ? 'Upcoming' : 'Closed'}</span>
                    <h2>{e.title}</h2>
                    {e.description && <p className="muted" style={{ fontSize: '.92rem' }}>{e.description}</p>}
                    <div className="facts">
                      <span className="fact">{e.question_count} questions</span>
                      <span className="fact">{e.total_timer ? `${e.duration_min} min` : 'No time limit'}</span>
                      <span className="fact">{fmtNum(e.question_count * e.marks_correct)} marks</span>
                    </div>
                    {w === 'soon' && <p className="exam-meta">Opens {when(e.opens_at)}</p>}
                  </div>
                  <button className="btn primary" disabled={w !== 'open'} onClick={() => onPick(e)}>
                    {w === 'open' ? 'Start →' : w === 'soon' ? 'Not open yet' : 'Closed'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Section eyebrow="How it works" title="Three steps. That is all."><Steps /></Section>
      <Section eyebrow="What you get" title="Built for how students really take exams."><Features /></Section>
      <Section eyebrow="Before you begin" title="A little preparation goes a long way."><Tips /></Section>
      <Section eyebrow="Good to know" title="Questions, answered."><Faq /></Section>

      <footer className="border-t-2 border-edge bg-ink text-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8">
          <div>
            <p className="font-display text-xl font-extrabold">MCQ Exam Portal</p>
            <p className="mt-1 text-sm opacity-70">Calm, fair and fast online exams. পরীক্ষা হোক নির্ভার।</p>
          </div>
          <Link href="/admin" className="rounded-xl border-2 border-bg px-4 py-2 font-display text-sm font-extrabold text-bg no-underline hover:bg-bg hover:text-ink">Teacher login</Link>
        </div>
      </footer>
    </main>
  );
}

