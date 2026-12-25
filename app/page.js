'use client';

import Link from 'next/link';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { api, fmtNum } from '@/lib/client';
import ReviewList from '@/components/ReviewList';
import MathText from '@/components/MathText';
import Dock from '@/components/Dock';
import CountUp from '@/components/CountUp';
import Confetti from '@/components/Confetti';
import { useNumbering } from '@/components/NumberingProvider';
import { stripLead } from '@/lib/numerals';

const HomeView = dynamic(() => import('@/components/home/HomeView'), {
  loading: () => <main className="page" aria-busy="true" />,
});

const when = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function readShowTimer() {
  try { return localStorage.getItem('showTimer') !== '0'; } catch { return true; }
}
function readShowCount() {
  try { return localStorage.getItem('showCount') !== '0'; } catch { return true; }
}
function saveShowCount(on) {
  try { localStorage.setItem('showCount', on ? '1' : '0'); } catch { /* ignore */ }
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
  const parts = [`Each correct answer: +${fmtNum(correct)} ${plural(correct)}.`];
  parts.push(
    negative > 0
      ? `Each wrong answer: −${fmtNum(negative)} ${plural(negative)}.`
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
        <Link href="/" className="brand">
          <span>MCQ<span className="hide-sm"> Exam</span> Portal</span>
        </Link>
        <div className="header-actions">
          <Dock />
          <Link href="/admin" className="header-link hide-sm">Instructor login</Link>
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

  // Keep Exam mounted across per-question deadline advances so timer visibility, warnings & sheet state persist.
  if (state.status === 'running') {
    return <Exam key={state.submissionId} initial={state} onFinished={setState} />;
  }
  if (state.status === 'finished') {
    return <Result state={state} onLeave={leave} error={error} />;
  }

  return (
    <>
      <SiteHeader />
      {picked ? (
        <StartExam
          exam={picked}
          onBack={() => {
            window.history.replaceState(null, '', window.location.pathname);
            setPicked(null);
            setError('');
          }}
          onStart={begin}
        />
      ) : (
        <HomeView
          exams={exams || []}
          onPick={setPicked}
          onLookup={lookup}
          error={error}
          windowState={windowState}
          when={when}
        />
      )}
    </>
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
  const [showCount, setShowCount] = useState(true);
  useEffect(() => { setShowTimer(readShowTimer()); setShowCount(readShowCount()); }, []);

  async function submit(e) {
    e.preventDefault();
    saveShowTimer(showTimer);
    saveShowCount(showCount);
    setBusy(true);
    setError('');
    try {
      await onStart(exam.id, name, ref, code, registration);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const hide = new Set(exam.hidden_rules || []);
  const lines = [];
  if (!hide.has('marking')) lines.push(...markingText(exam.marks_correct, exam.marks_negative));
  if (!hide.has('timer') && exam.total_timer) lines.push('The timer starts when you press Start exam. It cannot be paused.');
  if (!hide.has('locking')) lines.push('Pick an option and press Save & next to lock your answer.');
  if (!hide.has('skipping')) {
    lines.push(
      exam.question_seconds > 0
        ? `Each question has ${exam.question_seconds} seconds. Skipped and expired questions cannot be revisited.`
        : 'Press Skip to move on without picking. You can return to skipped questions before time runs out.'
    );
  }
  if (!hide.has('deadline') && (exam.total_timer || exam.closes_at)) lines.push('The exam submits itself when the deadline is reached.');
  if (!hide.has('closing') && exam.closes_at) lines.push(`This exam closes at ${when(exam.closes_at)}. Your time ends then at the latest.`);
  if (!hide.has('proctoring') && exam.detect_cheating) {
    lines.push('Stay on the exam screen. Switching tabs or windows is recorded and reported.');
    if (exam.max_violations > 0) lines.push(`After ${exam.max_violations} warnings your exam is submitted automatically.`);
    if (exam.require_fullscreen) lines.push('The exam must be taken in full screen.');
    lines.push('Copy, paste, right-click and developer shortcuts are disabled.');
  }
  for (const t of String(exam.custom_instructions || '').split('\n')) if (t.trim()) lines.push(t.trim());

  return (
    <main className="page wide">
      <button className="back-btn" onClick={onBack}>← All exams</button>
      <div className="briefing-grid">
        <section className="briefing-panel">
          <p className="eyebrow-sm" style={{ color: 'var(--accent)' }}>Exam Briefing</p>
          <h1 className="page-title">{exam.title}</h1>
          {exam.description && <p className="muted">{exam.description}</p>}
          <div className="facts" style={{ marginTop: 16 }}>
            <span className="fact">{exam.question_count} questions</span>
            <span className="fact">{exam.total_timer ? `${exam.duration_min} min` : 'Untimed'}</span>
            {exam.question_seconds > 0 && <span className="fact">{exam.question_seconds}s / question</span>}
            <span className="fact">{fmtNum(exam.question_count * exam.marks_correct)} marks</span>
            {exam.pass_percent > 0 && <span className="fact">Pass {fmtNum(exam.pass_percent)}%</span>}
          </div>
          {lines.length > 0 && (
            <ul className="rules">{lines.map((line, k) => <li key={k}>{line}</li>)}</ul>
          )}
        </section>

        <form className="card" onSubmit={submit}>
          <p className="eyebrow-sm">Candidate Details</p>
          <h2 className="card-title" style={{ marginBottom: 18 }}>Register &amp; begin</h2>
          <div className="field">
            <label htmlFor="student-name">Your name</label>
            <input
              id="student-name"
              className="input"
              value={name}
              maxLength={80}
              required
              autoComplete="name"
              placeholder="Enter your full name"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {exam.ref_mode !== 'hidden' && (
            <div className="field">
              <label htmlFor="student-ref">
                Roll number or ID {exam.ref_mode === 'required' ? '(required)' : '(optional)'}
              </label>
              <input
                id="student-ref"
                className="input"
                required={exam.ref_mode === 'required'}
                value={ref}
                maxLength={40}
                onChange={(e) => setRef(e.target.value)}
              />
            </div>
          )}
          {(exam.registration_fields || []).map((f) => {
            const domId = `reg-${f.id}`;
            const props = {
              id: domId,
              className: 'input',
              required: f.required,
              value: registration[f.id] || '',
              onChange: (e) => setRegistration((prev) => ({ ...prev, [f.id]: e.target.value })),
            };
            return (
              <div className="field" key={f.id}>
                <label htmlFor={domId}>
                  {f.label}
                  {f.required ? ' (required)' : ' (optional)'}
                </label>
                {f.type === 'select' ? (
                  <select {...props}>
                    <option value="">Choose…</option>
                    {f.options.map((o, i) => <option key={i}>{o}</option>)}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea {...props} maxLength={500} />
                ) : (
                  <input {...props} type={f.type} maxLength={500} />
                )}
              </div>
            );
          })}
          {exam.needs_code && (
            <div className="field">
              <label htmlFor="exam-access-code">Access code</label>
              <input
                id="exam-access-code"
                className="input mono"
                value={code}
                maxLength={40}
                autoComplete="off"
                onChange={(e) => setCode(e.target.value)}
              />
              <span className="help">Your examiner will give you this code.</span>
            </div>
          )}
          {exam.total_timer && (
            <label className="switch">
              <span>
                <b>Show the countdown timer</b>
                <small>Choose now. If turned off, the timer stays hidden for the whole exam.</small>
              </span>
              <input type="checkbox" checked={showTimer} onChange={(e) => setShowTimer(e.target.checked)} />
            </label>
          )}
          <label className="switch">
            <span>
              <b>Show answered count</b>
              <small>For example 12/30. Choose now to keep it visible or hidden during the exam.</small>
            </span>
            <input type="checkbox" checked={showCount} onChange={(e) => setShowCount(e.target.checked)} />
          </label>
          <button
            className="btn primary"
            style={{ width: '100%', padding: '12px 20px' }}
            type="submit"
            disabled={busy || !name.trim() || (exam.needs_code && !code.trim())}
          >
            {busy ? 'Starting…' : 'Start exam →'}
          </button>
          {error && <p className="notice" role="alert">{error}</p>}
        </form>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */

function Exam({ initial, onFinished }) {
  const { questions, total, endsAt, proctor } = initial;
  const timed = initial.questionDeadline != null;

  // Offset between the server clock and this device's clock, so the timer follows the server.
  const offset = useRef(initial.now - Date.now());
  const finishing = useRef(false);
  const lastEvent = useRef({});
  const pollBackoffUntil = useRef(0);

  const [answered, setAnswered] = useState(initial.answered);
  const [current, setCurrent] = useState(() => nextOpen(-1, questions, initial.answered));
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [remaining, setRemaining] = useState(() =>
    endsAt == null ? Infinity : endsAt - (Date.now() + offset.current)
  );
  const [confirming, setConfirming] = useState(false);
  const [violations, setViolations] = useState(proctor.violations);
  const [warn, setWarn] = useState(null);
  const [needFs, setNeedFs] = useState(false);
  const [questionLeft, setQuestionLeft] = useState(Infinity);

  // Sync per-question state when server advances to the next timed question without unmounting Exam.
  const prevDeadlineRef = useRef(initial.questionDeadline);
  useEffect(() => {
    offset.current = initial.now - Date.now();
    if (timed && prevDeadlineRef.current !== initial.questionDeadline) {
      prevDeadlineRef.current = initial.questionDeadline;
      pollBackoffUntil.current = 0;
      setAnswered(initial.answered);
      setCurrent(nextOpen(-1, initial.questions, initial.answered));
      setSelected(null);
      setMessage('');
      setQuestionLeft(initial.questionDeadline - (Date.now() + offset.current));
    }
  }, [initial, timed]);

  const answeredCount = Object.keys(answered).length;
  const open = total - answeredCount;

  useEffect(() => {
    if (!timed) return undefined;
    let busy = false;
    const tick = async () => {
      const left = initial.questionDeadline - (Date.now() + offset.current);
      setQuestionLeft(left);
      if (left <= 0 && !busy && Date.now() >= pollBackoffUntil.current) {
        busy = true;
        try {
          const next = await api('/api/state', { headers: { 'x-exam-active': '1' } });
          if (next.status === 'running' && next.questionDeadline === initial.questionDeadline) {
            pollBackoffUntil.current = Date.now() + 900;
          }
          onFinished(next);
        } catch {
          pollBackoffUntil.current = Date.now() + 1200;
        } finally {
          busy = false;
        }
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [timed, initial.questionDeadline, onFinished]);

  const over = remaining <= 0 || questionLeft <= 0;
  const q = current >= 0 ? questions[current] : null;
  const fsRequired = proctor.detect && proctor.fullscreen;
  const displayNumber = timed
    ? (initial.questionCursor ?? 0) + 1
    : q
      ? questions.findIndex((x) => x.id === q.id) + 1
      : 0;

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const s = await api('/api/finish', { method: 'POST', retries: 3 });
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
      if (now - (lastEvent.current[type] || 0) < 2500) return;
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
    if (!proctor.detect) return undefined;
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

  /* full screen */
  useEffect(() => {
    if (!fsRequired || !document.documentElement.requestFullscreen) return undefined;
    const sync = () => setNeedFs(!document.fullscreenElement);
    sync();
    const onChange = () => {
      if (!document.fullscreenElement) report('fullscreen_exit');
      sync();
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [fsRequired, report]);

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
    if (!proctor.detect || proctor.watermark === false) return null;
    const name = String(initial.studentName).replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 40);
    const svg =
      "<svg xmlns='http://www.w3.org/2000/svg' width='280' height='180'>" +
      "<text x='20' y='100' transform='rotate(-25 140 90)' font-family='sans-serif' font-size='16' " +
      `fill='rgba(20,20,19,0.06)'>${name}</text></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }, [proctor.detect, proctor.watermark, initial.studentName]);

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

  const pendingRef = useRef(false);
  const nextRef = useRef(null);

  async function onNext() {
    if (saving || over || current < 0) return;
    setMessage('');

    if (timed) {
      setSaving(true);
      try {
        onFinished(
          await api('/api/answer', {
            method: 'POST',
            retries: 2,
            body: { qid: questions[current].id, choice: selected },
          })
        );
      } catch (e) {
        if (e.message === 'over') finish();
        else if (e.offline) {
          pendingRef.current = true;
          setMessage('You are offline. Your answer is kept and will retry automatically when you reconnect.');
        } else {
          setMessage(e.message);
        }
      } finally {
        setSaving(false);
      }
      return;
    }

    if (selected === null) {
      const n = nextOpen(current, questions, answered);
      if (n < 0 || n === current) {
        setMessage('This is your last open question. Pick an answer, or submit your exam below.');
        return;
      }
      setCurrent(n);
      return;
    }

    setSaving(true);
    try {
      await api('/api/answer', {
        method: 'POST',
        retries: 2,
        body: { qid: questions[current].id, choice: selected },
      });
      commit();
    } catch (e) {
      if (e.message === 'over') finish();
      else if (e.message === 'locked') commit();
      else if (e.offline) {
        pendingRef.current = true;
        setMessage('You are offline. Your answer is kept and will retry automatically when you reconnect.');
      } else setMessage(e.message);
    } finally {
      setSaving(false);
    }
  }

  nextRef.current = onNext;
  useEffect(() => {
    const retry = () => {
      if (pendingRef.current && navigator.onLine) {
        pendingRef.current = false;
        nextRef.current?.();
      }
    };
    window.addEventListener('online', retry);
    const id = setInterval(retry, 5000);
    return () => { window.removeEventListener('online', retry); clearInterval(id); };
  }, []);

  const blockedByOverlay = needFs;
  const { num, letter } = useNumbering();
  const bnExam = questions.filter((x) => /[\u0980-\u09FF]/.test(x.q)).length > questions.length / 2;
  const [showSheet, setShowSheet] = useState(false);
  const pickRef = useRef(null);
  const onPick = useCallback((i) => pickRef.current?.(i), []);
  pickRef.current = (i) => { goTo(i); setShowSheet(false); };
  const [countOn] = useState(() => readShowCount());
  const [timerOn] = useState(() => readShowTimer());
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

  // Keyboard shortcuts: 1-6 picks an option, Enter advances.
  useEffect(() => {
    const onShortcut = (e) => {
      if (confirming || blockedByOverlay || warn || showSheet || over || saving || !q) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const numKey = Number(e.key);
      if (Number.isInteger(numKey) && numKey >= 1 && numKey <= q.options.length) {
        setSelected(q.options[numKey - 1].i);
      } else if (e.key === 'Enter' && e.target?.tagName !== 'BUTTON') {
        e.preventDefault();
        nextRef.current?.();
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [confirming, blockedByOverlay, warn, showSheet, over, saving, q]);

  return (
    <div className={'exam-root' + (proctor.detect ? ' no-select' : '')}>
      {watermark && <div className="watermark" style={{ backgroundImage: watermark }} aria-hidden="true" />}

      {!online && (
        <div className="offline-bar" role="alert">
          You are offline. Saved answers are safe; pending changes will retry when you reconnect.
        </div>
      )}

      <header className="exam-top">
        <div className="exam-top-inner">
          <div className="exam-title">
            <div className="exam-name">{initial.examTitle}</div>
            <div className="exam-sub">
              {q ? `Question ${displayNumber} of ${total}` : 'All questions answered'}
              {proctor.detect && violations > 0 && (
                <span className="warn-chip">
                  Warnings: {violations}{proctor.max > 0 ? ` / ${proctor.max}` : ''}
                </span>
              )}
            </div>
          </div>
          <div className="exam-top-right">
            {timerOn && (
              <>
                {timed && showTimer && (
                  <div className="timer sm" role="timer">
                    Q {Number.isFinite(questionLeft) ? formatTime(questionLeft) : '…'}
                  </div>
                )}
                <button
                  type="button"
                  className={
                    'timer' +
                    (Number.isFinite(remaining) && remaining < 5 * 60 * 1000 ? ' low' : '') +
                    (!showTimer ? ' hidden' : '')
                  }
                  onClick={() => setShowTimer((v) => !v)}
                  aria-label={showTimer ? 'Hide the timer' : 'Show the timer'}
                  title={showTimer ? 'Tap to hide the timer' : 'Tap to show the timer'}
                >
                  {showTimer
                    ? Number.isFinite(remaining)
                      ? formatTime(remaining)
                      : 'Untimed'
                    : Number.isFinite(remaining) && remaining < 5 * 60 * 1000
                      ? 'Last 5 min'
                      : 'Timer hidden'}
                </button>
              </>
            )}
            <Dock full />
          </div>
        </div>
        {countOn && (
          <div className="exam-progress-row">
            <progress className="exam-meter" value={answeredCount} max={total || 1} aria-label="Saved answers" />
            <span>{answeredCount}/{total}</span>
          </div>
        )}
      </header>

      <main className="exam-col">
        <section className="paper">
          {q ? (
            <>
              <div className="q-meta" key={`m${q.id}`}>
                <span className="q-no">{num(displayNumber, q.q)}</span>
                <span className="q-of">Choose one answer</span>
              </div>
              <h2 className="question" key={`q${q.id}`}>
                <MathText text={stripLead(q.q)} />
              </h2>
              <fieldset className="options" key={`o${q.id}`} disabled={over || saving}>
                <legend className="sr-only">Answer options</legend>
                {q.options.map((option, pos) => (
                  <label key={option.i} className={'option' + (selected === option.i ? ' picked' : '')}>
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
              <h2>Question Rail</h2>
              {countOn && <p className="counts">{answeredCount} answered · {open} left</p>}
            </div>
            <button type="button" className="sheet-close" onClick={() => setShowSheet(false)} aria-label="Close">✕</button>
          </div>
          <ul className="legend">
            <li><span className="dot done" /> Answered</li>
            <li><span className="dot todo" /> Not answered</li>
          </ul>
          <Palette
            questions={questions}
            answered={answered}
            current={current}
            locked={timed || over}
            bnExam={bnExam}
            num={num}
            onPick={onPick}
          />
          <div className="sheet-foot">
            <p className="marking">{markingText(initial.markCorrect, initial.markNegative).join(' ')}</p>
            <button
              className="btn solid"
              onClick={() => { setShowSheet(false); setConfirming(true); }}
              disabled={over}
            >
              Submit exam
            </button>
          </div>
        </section>
      </main>

      {q && (
        <div className="action-bar">
          <div className="action-bar-inner">
            <button type="button" className="btn ghost palette-btn" onClick={() => setShowSheet(true)}>
              ☰ {countOn ? `${answeredCount}/${total}` : 'Questions'}
            </button>
            <span className="kbd-hint">
              <span className="kbd">1–{q.options.length}</span> select
              <span className="kbd">Enter</span> {selected === null ? 'skip' : 'save'}
            </span>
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
              This exam must be taken in full screen. Time left:{' '}
              <strong>{Number.isFinite(remaining) ? formatTime(remaining) : 'Untimed'}</strong>.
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
  const [copied, setCopied] = useState(false);

  async function copyRef() {
    try {
      await navigator.clipboard.writeText(state.submissionId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function downloadResult() {
    setDownloadError('');
    try {
      const response = await fetch('/api/result-pdf', {
        headers: { 'x-exam-active': '1' },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('Result download unavailable.');
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'result-' + state.submissionId + '.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setDownloadError(e.message);
    }
  }

  return (
    <>
      <SiteHeader />
      {state.passed === true && <Confetti />}
      <main className="page">
        <p className="eyebrow-sm">Submission complete</p>
        <h1 className="page-title">{state.examTitle}</h1>
        <p className="muted">Result for {state.studentName}</p>

        <div className="result-summary">
          <div
            className={'ring ' + (state.passed === true ? 'pass' : state.passed === false ? 'fail' : '')}
            style={{ '--p': Math.max(0, Math.min(100, state.percent)) }}
          >
            <b><CountUp value={state.percent} />%</b>
          </div>
          <div>
            <p className="score"><CountUp value={state.score} /> / {fmtNum(state.totalMarks)} marks</p>
            <p className="score-sub">{markingText(state.markCorrect, state.markNegative).slice(0, 2).join(' ')}</p>
          </div>
          {state.passed !== null && (
            <p className={'verdict ' + (state.passed ? 'pass' : 'fail')}>
              {state.passed ? 'Passed' : 'Not passed'}
              <span> (pass mark {fmtNum(state.passPercent)}%)</span>
            </p>
          )}
          <div className="metric-grid">
            {[
              ['Correct', state.correct],
              ['Wrong', state.wrong],
              ['Skipped', state.unanswered],
            ].map(([label, value]) => (
              <div className="metric" key={label}>
                <span>{label}</span>
                <strong><CountUp value={value} decimals={0} duration={800} /></strong>
              </div>
            ))}
          </div>
        </div>

        {state.submissionId && (
          <div className="card" style={{ marginBottom: 18 }}>
            <label htmlFor="submission-id" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
              Submission ID
            </label>
            <div className="submission-ref-row">
              <input
                id="submission-id"
                className="input mono"
                readOnly
                value={state.submissionId}
                onFocus={(e) => e.target.select()}
              />
              <button type="button" className="btn ghost small" onClick={copyRef}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="help" style={{ marginTop: 6 }}>Keep this reference for your instructor.</p>
          </div>
        )}

        {state.endReason === 'violations' && (
          <p className="notice">
            Your exam was submitted automatically because you left the exam screen too many times.
          </p>
        )}
        {state.endReason === 'time' && (
          <p className="hint">Time ran out, so your exam was submitted automatically.</p>
        )}

        <div className="form-actions" style={{ marginTop: 20 }}>
          <button className="btn primary" onClick={downloadResult}>Download result (PDF)</button>
          <button className="btn ghost" onClick={onLeave}>Back to exams</button>
        </div>
        {error && <p className="notice">{error}</p>}
        {downloadError && <p className="notice">{downloadError}</p>}
        <p className="help" style={{ marginTop: 10 }}>
          Download your PDF before leaving — this screen cannot be reopened after refreshing or closing the tab.
        </p>

        {state.review ? (
          <ReviewList review={state.review} />
        ) : (
          <p className="hint" style={{ marginTop: 24 }}>
            Correct answers are not displayed for this exam.
          </p>
        )}
      </main>
    </>
  );
}
