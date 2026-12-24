'use client';

// The home page. Loaded only when it is shown, so students in an active exam
// never download landing page animation code.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { fmtNum } from '@/lib/client';
import {
  RotatingWord,
  SpecimenCard,
  QuoteCard,
  Marquee,
  Section,
  Steps,
  Features,
  Tips,
  Faq,
} from '@/components/home/HomeSections';

export default function HomeView({ exams, onPick, onLookup, error, windowState, when }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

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

  const filteredExams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exams.filter((e) => {
      const w = windowState(e);
      if (filter !== 'all' && w !== filter) return false;
      if (!q) return true;
      return (
        String(e.title || '').toLowerCase().includes(q) ||
        String(e.description || '').toLowerCase().includes(q)
      );
    });
  }, [exams, filter, query, windowState]);

  return (
    <main className="home overflow-x-clip">
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14 lg:pb-24 lg:pt-20">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="mb-4 font-mono text-xs font-bold uppercase tracking-[0.14em] text-accent"
            >
              Online Assessments &middot; অনলাইন পরীক্ষা
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.04 }}
              className="max-w-2xl font-display text-[clamp(2.45rem,6.5vw,4.5rem)] font-bold leading-[1.03] tracking-[-0.03em]"
            >
              Take your <RotatingWord /> with clarity.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.14 }}
              className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg"
            >
              A calm, distraction-free exam paper built for English and Bengali. Enter the code your instructor shared to begin right away.
            </motion.p>
            <motion.form
              onSubmit={submit}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="code-form mt-8"
            >
              <input
                className="code-input"
                value={code}
                maxLength={40}
                aria-label="Exam code"
                placeholder="ENTER CODE"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase().replace(/\s/g, ''));
                  setMessage('');
                }}
              />
              <button className="btn primary" type="submit" disabled={busy || !code.trim()}>
                {busy ? 'Checking…' : 'Start exam →'}
              </button>
            </motion.form>
            {(message || error) && (
              <p className="notice" role="alert" style={{ maxWidth: 520 }}>
                {message || error}
              </p>
            )}
            <QuoteCard />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16 }}
            className="w-full"
          >
            <SpecimenCard />
          </motion.div>
        </div>
      </section>

      <Marquee />

      {exams.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-5 pt-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow-sm">Public catalogue</p>
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                Open to everyone
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold text-muted">
              {filteredExams.length} of {exams.length} exam{exams.length === 1 ? '' : 's'}
            </span>
          </div>

          {exams.length > 1 && (
            <div className="toolbar">
              <input
                type="search"
                className="input"
                aria-label="Search open exams"
                placeholder="Search exams by title or topic…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="chips" role="group" aria-label="Filter by availability">
                {[
                  ['all', 'All'],
                  ['open', 'Open now'],
                  ['soon', 'Upcoming'],
                  ['closed', 'Closed'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className="chip"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredExams.length === 0 ? (
            <p className="card muted" style={{ marginTop: 14 }}>
              No public exams match your filter.
            </p>
          ) : (
            <ul className="exam-cards">
              {filteredExams.map((e) => {
                const w = windowState(e);
                return (
                  <li key={e.id} className="exam-card">
                    <div>
                      <span className={'availability ' + w}>
                        {w === 'open' ? 'Open now' : w === 'soon' ? 'Upcoming' : 'Closed'}
                      </span>
                      <h2>{e.title}</h2>
                      {e.description && (
                        <p className="muted" style={{ fontSize: '.9rem' }}>
                          {e.description}
                        </p>
                      )}
                      <div className="facts">
                        <span className="fact">{e.question_count} Qs</span>
                        <span className="fact">
                          {e.total_timer ? `${e.duration_min} min` : 'Untimed'}
                        </span>
                        <span className="fact">{fmtNum(e.question_count * e.marks_correct)} marks</span>
                      </div>
                      {w === 'soon' && <p className="exam-meta">Opens {when(e.opens_at)}</p>}
                      {w === 'open' && e.closes_at && (
                        <p className="exam-meta">Closes {when(e.closes_at)}</p>
                      )}
                    </div>
                    <button className="btn primary" disabled={w !== 'open'} onClick={() => onPick(e)}>
                      {w === 'open' ? 'Start exam →' : w === 'soon' ? 'Not open yet' : 'Closed'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <Section eyebrow="How it works" title="Three simple steps.">
        <Steps />
      </Section>
      <Section eyebrow="Built for focus" title="Everything an exam needs, nothing in the way.">
        <Features />
      </Section>
      <Section eyebrow="Before you begin" title="A quick checklist.">
        <Tips />
      </Section>
      <Section eyebrow="Good to know" title="Frequently asked.">
        <Faq />
      </Section>

      <footer className="border-t border-line bg-ink text-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-10">
          <div>
            <p className="font-display text-lg font-bold tracking-[-0.02em]">MCQ Exam Portal</p>
            <p className="mt-1 text-sm opacity-75">
              Calm, fair, and reliable online exams. পরীক্ষা হোক নির্ভার।
            </p>
          </div>
          <Link
            href="/admin"
            className="rounded-lg border border-bg/30 px-4 py-2 font-display text-sm font-semibold text-bg no-underline transition-colors hover:bg-bg hover:text-ink"
          >
            Instructor sign in
          </Link>
        </div>
      </footer>
    </main>
  );
}
