'use client';

import Link from 'next/link';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { RotatingWord, QuoteCard, Marquee, Section, Steps, Features, Tips, Faq } from '@/components/home/HomeSections';
import { api, fmtNum } from '@/lib/client';
import ReviewList from '@/components/ReviewList';
import MathText from '@/components/MathText';
import Dock from '@/components/Dock';

const Hero3D = dynamic(() => import('@/components/home/Hero3D'), { ssr: false });
import CountUp from '@/components/CountUp';
import Confetti from '@/components/Confetti';
import { useNumbering } from '@/components/NumberingProvider';

const when = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function readShowTimer() {
  try { return localStorage.getItem('showTimer') !== '0'; } catch { return true; }
}
function saveShowTimer(on) {
  try { localStorage.setItem('showTimer', on ? '1' : '0'); } catch { /* ignore */ }
}

// The question grid. Memoised: the exam timer ticks every second, but the grid only changes when answers do.
const Palette = memo(function Palette({ questions, answered, current, locked, bnExam, num, onPick }) {
  return (
    <div className="bubbles">
      {questions.map((item, i) => {
        const isDone = answered[item.id] !== undefined;
        return (
          <button
            key={item.id}
            type="button"
            className={'bubble ' + (isDone ? 'done' : 'todo') + (i === current ? ' current' : '')}
            disabled={locked || isDone}
            onClick={() => onPick(i)}
            aria-label={`Question ${i + 1}, ${isDone ? 'answered' : 'not answered'}`}
            aria-current={i === current ? 'step' : undefined}
          >
            {num(i + 1, bnExam ? 'ক' : 'a')}
          </button>
        );
      })}
    </div>
  );
});

function formatTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

// Next question after `from` that has no saved answer. Wraps around. -1 if none.
function nextOpen(from, questions, answered) {
  const n = questions.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (answered[questions[i].id] === undefined) return i;
  }
  return -1;
}

function markingText(correct, negative) {
  const plural = (n) => (n === 1 ? 'mark' : 'marks');
  const parts = [`Each correct answer: plus ${fmtNum(correct)} ${plural(correct)}.`];
  parts.push(
    negative > 0
      ? `Each wrong answer: minus ${fmtNum(negative)} ${plural(negative)}.`
      : 'No negative marking.'
  );
  parts.push('Unanswered questions score 0.');
  return parts;
}

function windowState(exam) {
  const now = Date.now();
  if (exam.opens_at && now < new Date(exam.opens_at).getTime()) return 'soon';
  if (exam.closes_at && now >= new Date(exam.closes_at).getTime()) return 'closed';
  return 'open';
}

function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand">MCQ<span className="hide-sm">&nbsp;Exam</span>&nbsp;Portal</Link>
        <div className="header-actions">
          <Dock />
          <Link href="/admin" className="header-link hide-sm">Teacher login</Link>
        </div>
      </div>
    </header>
  );
}

function Modal({ children }) {
  return (
    <div className="modal-backdrop">
      <div className="modal" role="alertdialog" aria-modal="true">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export default function Portal() {
  const [state, setState] = useState(null);
  const [exams, setExams] = useState(null);
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState('');

  // Finds one exam by the code the teacher gave out and opens its start screen.
  const lookup = useCallback(async (raw) => {
    const code = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) throw new Error('Enter the exam code.');
    const r = await api('/api/exams?code=' + encodeURIComponent(code));
    const match = r.exams[0];
    if (!match) throw new Error('No exam found for this code. Check it and try again.');
    const w = windowState(match);
    if (w === 'soon') throw new Error(`This exam opens ${when(match.opens_at)}.`);
    if (w === 'closed') throw new Error('This exam is closed.');
    setPicked(match);
  }, []);

  const load = useCallback(async () => {
    try {
      const s = await api('/api/state');
      if (s.status === 'none') {
        const list = await api('/api/exams');
        setExams(list.exams);
        const code = new URLSearchParams(window.location.search).get('exam');
        if (code) {
          try { await lookup(code); } catch (e) { setError(e.message); }
        }
      }
      setState(s);
      if (!new URLSearchParams(window.location.search).has('exam')) setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [lookup]);

  useEffect(() => {
    load();
  }, [load]);

  async function begin(examId, name, ref, code, registration) {
    const s = await api('/api/start', { method: 'POST', body: { examId, name, ref, code, registration } });
    setState(s);
  }

  async function leave() {
    try {
      await api('/api/leave', { method: 'POST' });
    } catch (e) {
      setError(e.message);
      return;
    }
    // Reload after the server clears the completed attempt cookie.
    window.location.replace(window.location.pathname);
  }

  if (!state) {
    return (
      <>
        <SiteHeader />
        <main className="page">
          {error ? (
            <>
              <p className="notice">{error}</p>
              <p style={{ marginTop: 16 }}>
                <button className="btn primary" onClick={load}>Try again</button>
              </p>
            </>
          ) : (
            <p className="muted">Loading…</p>
          )}
        </main>
      </>
    );
  }

  if (state.status === 'running') return <Exam key={state.questionDeadline || 'normal'} initial={state} onFinished={setState} />;
  if (state.status === 'finished') return <Result state={state} onLeave={leave} error={error} />;

  return (
    <>
      <SiteHeader />
      {picked ? (
        <StartExam exam={picked} onBack={() => { window.history.replaceState(null, '', window.location.pathname); setPicked(null); setError(''); }} onStart={begin} />
      ) : (
        <Home exams={exams || []} onPick={setPicked} onLookup={lookup} error={error} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function Home({ exams, onPick, onLookup, error }) {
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
            className="mb-5 inline-block rounded-full border-2 border-edge bg-accent2 px-3 py-1 font-mono text-xs font-bold uppercase tracking-[.14em] text-on shadow-[2px_2px_0_var(--edge)]"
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

/* ------------------------------------------------------------------ */

function StartExam({ exam, onBack, onStart }) {
  const [registration, setRegistration] = useState({});
  const [name, setName] = useState('');
  const [ref, setRef] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showTimer, setShowTimer] = useState(true);
  useEffect(() => { setShowTimer(readShowTimer()); }, []);

  async function submit(e) {
    e.preventDefault();
    saveShowTimer(showTimer);
    setBusy(true);
    setError('');
    try {
      await onStart(exam.id, name, ref, code, registration);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <button className="back-btn" onClick={onBack}>← All exams</button>
      <section className="editor-hero start-hero">
        <div className="editor-hero-main">
          <h1 className="page-title">{exam.title}</h1>
          {exam.description && <p className="muted">{exam.description}</p>}
          <div className="facts" style={{ marginTop: 14 }}>
            <span className="fact">{exam.question_count} questions</span>
            <span className="fact">{exam.total_timer ? `${exam.duration_min} minutes` : 'No time limit'}</span>
            <span className="fact">{fmtNum(exam.question_count * exam.marks_correct)} marks</span>
            {exam.pass_percent > 0 && <span className="fact">Pass {fmtNum(exam.pass_percent)}%</span>}
          </div>
        </div>
      </section>

      {(() => {
        const hide = new Set(exam.hidden_rules || []);
        const lines = [];
        if (!hide.has('marking')) lines.push(...markingText(exam.marks_correct, exam.marks_negative));
        if (!hide.has('timer') && exam.total_timer) lines.push('The timer starts when you press Start exam. It cannot be paused.');
        if (!hide.has('locking')) lines.push('Pick an option and press Next to save it. A saved answer is locked.');
        if (!hide.has('skipping')) lines.push(exam.question_seconds > 0 ? `Each question has ${exam.question_seconds} seconds. Skipped and expired questions cannot be revisited.` : 'Press Next without picking to skip. You can return to skipped questions before time runs out.');
        if (!hide.has('deadline') && (exam.total_timer || exam.closes_at)) lines.push('The exam submits itself when the deadline is reached.');
        if (!hide.has('closing') && exam.closes_at) lines.push(`This exam closes at ${when(exam.closes_at)}. Your time ends then at the latest.`);
        if (!hide.has('proctoring') && exam.detect_cheating) {
          lines.push('Stay on the exam screen. Switching tabs or windows is recorded and reported.');
          if (exam.max_violations > 0) lines.push(`After ${exam.max_violations} warnings your exam is submitted automatically.`);
          if (exam.require_fullscreen) lines.push('The exam must be taken in full screen.');
          lines.push('Copy, paste, right-click and developer shortcuts are disabled.');
        }
        for (const t of String(exam.custom_instructions || '').split('\n')) if (t.trim()) lines.push(t.trim());
        return lines.length ? <ul className="rules">{lines.map((line, k) => <li key={k}>{line}</li>)}</ul> : null;
      })()}

      <form className="card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input
            id="name" className="input" value={name} maxLength={80} required
            autoComplete="name" onChange={(e) => setName(e.target.value)}
          />
        </div>
        {exam.ref_mode !== "hidden" && <div className="field">
          <label htmlFor="ref">Roll number or ID {exam.ref_mode === "required" ? "(required)" : "(optional)"}</label>
          <input id="ref" className="input" required={exam.ref_mode === "required"} value={ref} maxLength={40} onChange={(e) => setRef(e.target.value)} />
        </div>}
        {(exam.registration_fields || []).map(f => {
          const props = {id:f.id,className:'input',required:f.required,value:registration[f.id]||'',onChange:e=>setRegistration(prev=>({...prev,[f.id]:e.target.value}))};
          return <div className="field" key={f.id}><label htmlFor={f.id}>{f.label}{f.required?' (required)':' (optional)'}</label>{f.type==='select'?<select {...props}><option value="">Choose…</option>{f.options.map((o,i)=><option key={i}>{o}</option>)}</select>:f.type==='textarea'?<textarea {...props} maxLength={500}/>:<input {...props} type={f.type} maxLength={500}/>}</div>;
        })}
        {exam.needs_code && (
          <div className="field">
            <label htmlFor="code">Access code</label>
            <input
              id="code" className="input" value={code} maxLength={40} autoComplete="off"
              onChange={(e) => setCode(e.target.value)}
            />
            <span className="help">Your examiner will give you this code.</span>
          </div>
        )}
        {exam.total_timer && (
          <label className="switch">
            <span><b>Show the countdown timer</b><small>Choose now. If you leave this off, the timer stays hidden for the whole exam. The exam still ends on time.</small></span>
            <input type="checkbox" checked={showTimer} onChange={(e) => setShowTimer(e.target.checked)} />
          </label>
        )}
        <button
          className="btn primary" type="submit"
          disabled={busy || !name.trim() || (exam.needs_code && !code.trim())}
        >
          {busy ? 'Starting…' : 'Start exam'}
        </button>
        {error && <p className="notice" role="alert">{error}</p>}
      </form>
    </main>
  );
}

/* ------------------------------------------------------------------ */

function Exam({ initial, onFinished }) {
  const { questions, total, endsAt, proctor } = initial;

  // Offset between the server clock and this device's clock, so the timer follows the server.
  const offset = useRef(initial.now - Date.now());
  const finishing = useRef(false);
  const lastEvent = useRef({});

  const [answered, setAnswered] = useState(initial.answered);
  const [current, setCurrent] = useState(() => nextOpen(-1, questions, initial.answered));
  const [selected, setSelected] = useState(null); // original option index
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [remaining, setRemaining] = useState(() => endsAt == null ? Infinity : endsAt - (Date.now() + offset.current));
  const [confirming, setConfirming] = useState(false);
  const [violations, setViolations] = useState(proctor.violations);
  const [warn, setWarn] = useState(null); // { violations, max }
  const [needFs, setNeedFs] = useState(false);

  const answeredCount = Object.keys(answered).length;
  const open = total - answeredCount;
  const [questionLeft, setQuestionLeft] = useState(Infinity);
  const timed = initial.questionDeadline != null;
  useEffect(() => {
    if (!timed) return;
    let busy = false;
    const tick = async () => {
      const left = initial.questionDeadline - (Date.now() + offset.current);
      setQuestionLeft(left);
      if (left <= 0 && !busy) { busy = true; try { onFinished(await api('/api/state', { headers: { 'x-exam-active': '1' } })); } catch { busy = false; } }
    };
    tick(); const id = setInterval(tick, 250); return () => clearInterval(id);
  }, [timed, initial.questionDeadline, onFinished]);
  const over = remaining <= 0 || questionLeft <= 0;
  const q = current >= 0 ? questions[current] : null;
  const fsRequired = proctor.detect && proctor.fullscreen;

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const s = await api('/api/finish', { method: 'POST' });
      onFinished(s);
    } catch {
      finishing.current = false;
      setMessage('Could not submit. Check your connection. We will keep trying.');
    }
  }, [onFinished]);

  /* timer */
  useEffect(() => {
    const id = setInterval(() => {
      const left = endsAt == null ? Infinity : endsAt - (Date.now() + offset.current);
      setRemaining(left);
      if (left <= 0) finish();
    }, 500);
    return () => clearInterval(id);
  }, [endsAt, finish]);

  /* cheating protection: report events to the server */
  const report = useCallback(
    async (type) => {
      const now = Date.now();
      if (now - (lastEvent.current[type] || 0) < 2500) return; // ignore repeats within 2.5 seconds
      lastEvent.current[type] = now;
      try {
        const r = await api('/api/event', { method: 'POST', body: { type } });
        if (r.finished && r.state) {
          onFinished(r.state);
          return;
        }
        if (type === 'tab_switch' || type === 'fullscreen_exit') {
          setViolations(r.violations ?? 0);
          setWarn({ violations: r.violations ?? 0, max: r.max ?? 0 });
        }
      } catch {
        /* ignore */
      }
    },
    [onFinished]
  );

  useEffect(() => {
    if (!proctor.detect) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') report('tab_switch');
    };
    const onBlur = () => report('tab_switch');
    const stop = (type) => (e) => {
      e.preventDefault();
      report(type);
    };
    const onKey = (e) => {
      const k = String(e.key).toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blocked =
        e.key === 'F12' ||
        (mod && ['c', 'v', 'x', 'p', 's', 'u', 'a'].includes(k)) ||
        (mod && e.shiftKey && ['i', 'j', 'c'].includes(k));
      if (blocked) {
        e.preventDefault();
        report('blocked_key');
      }
    };
    const handlers = {
      copy: stop('copy'),
      cut: stop('copy'),
      paste: stop('paste'),
      contextmenu: stop('context_menu'),
      dragstart: (e) => e.preventDefault(),
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('keydown', onKey);
    for (const [name, fn] of Object.entries(handlers)) document.addEventListener(name, fn);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('keydown', onKey);
      for (const [name, fn] of Object.entries(handlers)) document.removeEventListener(name, fn);
    };
  }, [proctor.detect, report]);

  /* full screen (only where the browser supports it) */
  useEffect(() => {
    if (!fsRequired || !document.documentElement.requestFullscreen) return;
    const sync = () => setNeedFs(!document.fullscreenElement);
    sync();
    const onChange = () => {
      if (!document.fullscreenElement) report('fullscreen_exit');
      sync();
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [fsRequired, report]);

  // Leave full screen when the exam ends.
  useEffect(
    () => () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    },
    []
  );

  function enterFullscreen() {
    document.documentElement.requestFullscreen().catch(() => {});
  }

  /* faint watermark with the student's name */
  const watermark = useMemo(() => {
    if (!proctor.detect) return null;
    const name = String(initial.studentName).replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 40);
    const svg =
      "<svg xmlns='http://www.w3.org/2000/svg' width='280' height='180'>" +
      "<text x='20' y='100' transform='rotate(-25 140 90)' font-family='sans-serif' font-size='17' " +
      `fill='rgba(20,33,61,0.07)'>${name}</text></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }, [proctor.detect, initial.studentName]);

  /* answering */
  function goTo(i) {
    if (over || saving || answered[questions[i].id] !== undefined) return;
    setCurrent(i);
    setSelected(null);
    setMessage('');
  }

  function commit() {
    const next = { ...answered, [questions[current].id]: selected };
    setAnswered(next);
    setSelected(null);
    setCurrent(nextOpen(current, questions, next));
  }

  async function onNext() {
    if (saving || over || current < 0) return;
    setMessage('');

    if (timed) { setSaving(true); try { onFinished(await api('/api/answer', { method: 'POST', body: { qid: questions[current].id, choice: selected } })); } catch(e) { setMessage(e.message); } finally { setSaving(false); } return; }
    // Nothing picked: skip to the next open question.
    if (selected === null) {
      const n = nextOpen(current, questions, answered);
      if (n < 0 || n === current) {
        setMessage('This is your last open question. Pick an answer, or submit your exam below.');
        return;
      }
      setCurrent(n);
      return;
    }

    // Something picked: save it (locks it), then move on.
    setSaving(true);
    try {
      await api('/api/answer', { method: 'POST', body: { qid: questions[current].id, choice: selected } });
      commit();
    } catch (e) {
      if (e.message === 'over') finish();
      else if (e.message === 'locked') commit();
      else setMessage(e.message);
    } finally {
      setSaving(false);
    }
  }

  const blockedByOverlay = needFs;

  const { num, letter } = useNumbering();
  const bnExam = questions.filter((x) => /[\u0980-\u09FF]/.test(x.q)).length > questions.length / 2;
  const [showSheet, setShowSheet] = useState(false);
  const pickRef = useRef(null);
  const onPick = useCallback((i) => pickRef.current?.(i), []);
  pickRef.current = (i) => { goTo(i); setShowSheet(false); };
  const [timerOn] = useState(() => readShowTimer()); // chosen on the start screen; if off, the timer stays hidden for the whole exam
  const [showTimer, setShowTimer] = useState(timerOn);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  function toggleTimer() {
    setShowTimer((v) => !v);
  }

  return (
    <div className={'exam-root' + (proctor.detect ? ' no-select' : '')}>
      {watermark && <div className="watermark" style={{ backgroundImage: watermark }} aria-hidden="true" />}

      {!online && <div className="offline-bar" role="alert">You are offline. Reconnect before pressing Next, or your answer will not be saved.</div>}

      <header className="exam-top">
        <div className="exam-top-inner">
          <div className="exam-title">
            <div className="exam-name">{initial.examTitle}</div>
            <div className="exam-sub">
              {q ? `Question ${timed ? initial.questionCursor + 1 : current + 1} of ${total}` : 'All questions answered'}
              {proctor.detect && violations > 0 && (
                <span className="warn-chip">Warnings: {violations}{proctor.max > 0 ? ` of ${proctor.max}` : ''}</span>
              )}
            </div>
          </div>
          <div className="exam-top-right">
            {timerOn && (
              <>
            {timed && showTimer && <div className="timer sm" role="timer">Q {Number.isFinite(questionLeft) ? formatTime(questionLeft) : '…'}</div>}
            <button
              type="button"
              className={'timer' + (Number.isFinite(remaining) && remaining < 5 * 60 * 1000 ? ' low' : '') + (!showTimer ? ' hidden' : '')}
              onClick={toggleTimer}
              aria-label={showTimer ? 'Hide the timer' : 'Show the timer'}
              title={showTimer ? 'Tap to hide the timer' : 'Tap to show the timer'}
            >
              {showTimer ? (Number.isFinite(remaining) ? formatTime(remaining) : 'Untimed') : Number.isFinite(remaining) && remaining < 5 * 60 * 1000 ? 'Last 5 min' : 'Timer hidden'}
            </button>
              </>
            )}
            <Dock full />
          </div>
        </div>
        <div className="exam-progress-row">
          <progress className="exam-meter" value={answeredCount} max={total || 1} aria-label="Saved answers" />
          <span>{answeredCount}/{total}</span>
        </div>
      </header>

      <main className="exam-col">
        <section className="paper">
          {q ? (
            <>
              <div className="q-meta" key={`m${q.id}`}>
                <span className="q-no">{num(questions.findIndex((x) => x.id === q.id) + 1, q.q)}</span>
                <span className="q-of">Choose one answer</span>
              </div>
              <h2 className="question" key={`q${q.id}`}><MathText text={q.q} /></h2>
              <fieldset className="options" key={`o${q.id}`} disabled={over || saving}>
                <legend className="sr-only">Answer options</legend>
                {q.options.map((option, pos) => (
                  <label key={option.i} className={'option' + (selected === option.i ? ' picked' : '')} style={{ '--i': pos }}>
                    <input
                      type="radio"
                      name={`q${q.id}`}
                      checked={selected === option.i}
                      onChange={() => setSelected(option.i)}
                    />
                    <span className="letter">{letter(pos, q.q)}</span>
                    <span className="opt-text"><MathText text={option.t} /></span>
                  </label>
                ))}
              </fieldset>
            </>
          ) : (
            <div className="all-done">
              <h2>You have answered every question.</h2>
              <p>Submit now to see your marks, or wait for the timer to run out.</p>
              <button className="btn primary" onClick={() => setConfirming(true)} disabled={over}>
                Submit exam
              </button>
            </div>
          )}
          {message && <p className="notice" role="alert">{message}</p>}
        </section>

        {showSheet && <div className="sheet-backdrop" onClick={() => setShowSheet(false)} />}
        <section className={'sheet' + (showSheet ? ' open' : '')} aria-label="Question list">
          <div className="sheet-head">
            <div>
              <h2>Questions</h2>
              <p className="counts">{answeredCount} answered · {open} left</p>
            </div>
            <button type="button" className="sheet-close" onClick={() => setShowSheet(false)} aria-label="Close">✕</button>
          </div>
          <ul className="legend">
            <li><span className="dot done" /> Answered</li>
            <li><span className="dot todo" /> Not answered</li>
          </ul>
          <Palette questions={questions} answered={answered} current={current} locked={timed || over} bnExam={bnExam} num={num} onPick={onPick} />
          <div className="sheet-foot">
            <p className="marking">{markingText(initial.markCorrect, initial.markNegative).join(' ')}</p>
            <button className="btn solid" onClick={() => { setShowSheet(false); setConfirming(true); }} disabled={over}>
              Submit exam
            </button>
          </div>
        </section>
      </main>

      {q && (
        <div className="action-bar">
          <div className="action-bar-inner">
            <button type="button" className="btn ghost palette-btn" onClick={() => setShowSheet(true)}>
              ☰ {answeredCount}/{total}
            </button>
            <button className="btn primary grow" onClick={onNext} disabled={saving || over}>
              {saving ? 'Saving…' : selected === null ? 'Skip →' : 'Save & next →'}
            </button>
          </div>
        </div>
      )}

      {confirming && !blockedByOverlay && (
        <Modal>
          <h2>Submit the exam?</h2>
          <p>
            {open > 0
              ? `${open} question${open === 1 ? ' is' : 's are'} not answered and will score 0. `
              : ''}
            You cannot change anything after you submit.
          </p>
          <div className="form-actions">
            <button className="btn primary" onClick={() => { setConfirming(false); finish(); }}>
              Yes, submit
            </button>
            <button className="btn ghost" onClick={() => setConfirming(false)}>Keep working</button>
          </div>
        </Modal>
      )}

      {warn && !needFs && (
        <Modal>
          <h2>You left the exam screen</h2>
          <p>
            {warn.max > 0
              ? `Warning ${warn.violations} of ${warn.max}. After ${warn.max} warnings your exam is submitted automatically.`
              : 'This has been recorded and will be reported to your examiner.'}
          </p>
          <div className="form-actions">
            <button className="btn primary" onClick={() => setWarn(null)}>Continue exam</button>
          </div>
        </Modal>
      )}

      {needFs && (
        <div className="fs-overlay">
          <div className="modal">
            <h2>Full screen is required</h2>
            <p>
              This exam must be taken in full screen. Time left: <strong>{formatTime(remaining)}</strong>.
              {warn && warn.max > 0 ? ` Warning ${warn.violations} of ${warn.max}.` : ''}
            </p>
            <div className="form-actions">
              <button className="btn primary" onClick={enterFullscreen}>Enter full screen</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Result({ state, onLeave, error }) {
  const [downloadError, setDownloadError] = useState('');
  async function downloadResult() {
    try {
      const response = await fetch('/api/result-pdf', { headers: { 'x-exam-active': '1' }, cache: 'no-store' });
      if (!response.ok) throw new Error('Result download unavailable.');
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'result-' + state.submissionId + '.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setDownloadError(e.message); }
  }
  return (
    <>
      <SiteHeader />
      {state.passed === true && <Confetti />}
      <main className="page">
        <h1 className="page-title">{state.examTitle}</h1>
        <p className="muted">Result for {state.studentName}</p>
        {state.submissionId && <div className="card"><label htmlFor="submission-id">Unique submission ID</label><input id="submission-id" className="input" readOnly value={state.submissionId} onFocus={e => e.target.select()} /><p className="help">Keep this reference for your instructor.</p></div>}
        <div className="result-summary">
          <div className={'ring ' + (state.passed === true ? 'pass' : state.passed === false ? 'fail' : '')} style={{ '--p': Math.max(0, Math.min(100, state.percent)) }}>
            <b><CountUp value={state.percent} />%</b>
          </div>
          <div>
            <p className="score"><CountUp value={state.score} /> / {fmtNum(state.totalMarks)} marks</p>
            <p className="score-sub">{markingText(state.markCorrect, state.markNegative).slice(0, 2).join(' ')}</p>
          </div>
          <div className="metric-grid">{[['Correct', state.correct], ['Wrong', state.wrong], ['Skipped', state.unanswered]].map(([label, value], idx) => <div className="metric" key={label} style={{ '--i': idx }}><span>{label}</span><strong><CountUp value={value} decimals={0} duration={900} /></strong></div>)}</div>
        </div>
        {state.passed !== null && (
          <p className={'verdict ' + (state.passed ? 'pass' : 'fail')}>
            {state.passed ? 'Passed' : 'Not passed'}
            <span> (pass mark {fmtNum(state.passPercent)}%)</span>
          </p>
        )}
        {state.endReason === 'violations' && (
          <p className="notice">
            Your exam was submitted automatically because you left the exam screen too many times.
          </p>
        )}
        {state.endReason === 'time' && <p className="hint">Time ran out, so your exam was submitted automatically.</p>}

        <div className="form-actions" style={{ marginTop: 20 }}>
          <button className="btn primary" onClick={downloadResult}>Download result (PDF)</button>
          <button className="btn ghost" onClick={onLeave}>Back to exams / Start another exam</button>
        </div>
        {error && <p className="notice">{error}</p>}

        {downloadError && <p className="notice">{downloadError}</p>}
        <p className="help">Download your result before leaving. This screen cannot be reopened after refreshing or closing the tab.</p>
        {state.review ? (
          <ReviewList review={state.review} />
        ) : (
          <p className="hint" style={{ marginTop: 24 }}>
            The correct answers are not shown for this exam.
          </p>
        )}
      </main>
    </>
  );
}
