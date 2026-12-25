'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { fmtNum } from '@/lib/client';
import {
  SpecimenCard,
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
      <section className="arrival">
        <div className="arrival-inner">
          <div>
            <p className="eyebrow-sm">Student portal · অনলাইন পরীক্ষা</p>
            <h1>Ready for <br />your <em>exam?</em></h1>
            <p className="lead">Enter the code from your instructor to view the exam details. No account needed.</p>
            <form onSubmit={submit} className="code-form">
              <input
                className="code-input"
                value={code}
                maxLength={40}
                aria-label="Exam code"
                placeholder="EXAM CODE"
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
                {busy ? 'Checking…' : 'View exam →'}
              </button>
            </form>
            {(message || error) && (
              <p className="notice" role="alert" style={{ maxWidth: 500 }}>
                {message || error}
              </p>
            )}

            {exams.length > 0 && <a className="browse" href="#directory">Browse public exams ↓</a>}
          </div>
          <SpecimenCard />
        </div>
      </section>

      {exams.length > 0 && (
        <section id="directory" className="mx-auto w-full max-w-[1240px] px-6 pt-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow-sm">Exam directory</p>
              <h2 className="font-display text-2xl font-bold tracking-[-0.025em] sm:text-3xl">
                Public exams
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
                placeholder="Filter by title or subject…"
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

      <Section eyebrow="Workflow" title="Three steps from code to PDF.">
        <Steps />
      </Section>
      <Section eyebrow="Capabilities" title="What the portal supports">
        <Features />
      </Section>
      <Section eyebrow="Checklist" title="Before you press Start.">
        <Tips />
      </Section>
      <Section eyebrow="FAQ" title="Common questions.">
        <Faq />
      </Section>

      <footer className="border-t border-line bg-[var(--panel-dark)] text-[var(--panel-dark-ink)]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-6 py-10">
          <div>
            <p className="font-display text-lg font-bold tracking-[-0.02em]">MCQ Exam Portal</p>
            <p className="mt-1 text-sm text-[var(--panel-dark-muted)]">
              Fast, fair, bilingual online exams. পরীক্ষা হোক নির্ভার।
            </p>
          </div>
          <Link
            href="/admin"
            className="rounded-md border border-[var(--panel-dark-line)] bg-[var(--panel-dark-2)] px-4 py-2 font-display text-sm font-semibold text-[var(--panel-dark-ink)] no-underline transition-colors hover:border-accent"
          >
            Instructor console →
          </Link>
        </div>
      </footer>
    </main>
  );
}
