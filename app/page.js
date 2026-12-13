'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, fmtNum } from '@/lib/client';
import ReviewList from '@/components/ReviewList';
import MathText from '@/components/MathText';

const LETTERS = 'ABCDEFGH';
const when = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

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
        <Link href="/" className="brand">MCQ Exam Portal</Link>
        <Link href="/admin" className="header-link">Admin login</Link>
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

  const load = useCallback(async () => {
    try {
      const s = await api('/api/state');
      if (s.status === 'none') {
        const list = await api('/api/exams');
        setExams(list.exams);
        const code = new URLSearchParams(window.location.search).get('exam')?.trim().toUpperCase();
        if (code) {
          const match = list.exams.find(e => (`EX-${e.id}` === code || e.exam_code === code));
          if (match && windowState(match) === 'open') setPicked(match);
          else setError('This shared exam is unavailable or not open yet.');
        }
      }
      setState(s);
      if (!new URLSearchParams(window.location.search).has('exam')) setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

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
        <Home exams={exams || []} onPick={setPicked} error={error} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function Home({ exams, onPick, error }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const visible = exams.filter(e => (filter === 'all' || windowState(e) === filter) && (`${e.title} ${e.description || ''}`.toLowerCase().includes(query.toLowerCase().trim()) || (`EX-${e.id}`.toLowerCase() === query.toLowerCase().trim() || e.exam_code?.toLowerCase() === query.toLowerCase().trim())));
  return (
    <main className="page wide">
      <section className="hero"><div className="eyebrow">ASSESSMENT WORKSPACE</div><h1>Make every answer count.</h1><p>Find your assessment, prepare with confidence, and track your performance.</p><div className="hero-metrics"><span><b>{exams.filter(e => windowState(e) === 'open').length}</b> Open exams</span><span><b>{exams.length}</b> Published assessments</span></div></section>
      <div className="section-head"><h2>Available exams</h2></div>
      {error && <p className="notice" role="alert">{error}</p>}
      {exams.length === 0 ? (
        <p className="lead">No exams are open right now. Please check back later.</p>
      ) : (
        <>
          <div className="toolbar"><input className="input" type="search" aria-label="Search exams" placeholder="Search title or exam code (EX-123)…" value={query} onChange={e => setQuery(e.target.value)} /><select className="input" aria-label="Filter exam availability" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All assessments</option><option value="open">Open now</option><option value="soon">Upcoming</option><option value="closed">Closed</option></select></div>
          {!visible.length && <p className="card muted">No matching assessments.</p>}
          <ul className="exam-cards">
            {visible.map((e) => {
              const w = windowState(e);
              return (
                <li key={e.id} className="exam-card">
                  <div>
                    <span className={"availability " + w}>{w === "open" ? "Open now" : w === "soon" ? "Upcoming" : "Closed"}</span><h2>{e.title}</h2><p className="exam-meta">Exam code: {e.exam_code || `EX-${e.id}`}</p>
                    {e.description && <p className="muted">{e.description}</p>}
                    <p className="exam-meta">
                      {e.question_count} questions, {e.total_timer ? `${e.duration_min} minutes` : 'No total time limit'},{' '}
                      {fmtNum(e.question_count * e.marks_correct)} marks
                      {e.marks_negative > 0
                        ? `, minus ${fmtNum(e.marks_negative)} for each wrong answer`
                        : ''}
                      {e.pass_percent > 0 ? `, pass mark ${fmtNum(e.pass_percent)}%` : ''}
                    </p>
                    {w === 'soon' && <p className="exam-meta">Opens {when(e.opens_at)}</p>}
                    {w === 'closed' && <p className="exam-meta">This exam has closed.</p>}
                    {w === 'open' && e.closes_at && <p className="exam-meta">Open until {when(e.closes_at)}</p>}
                  </div>
                  <button className="btn primary" disabled={w !== 'open'} onClick={() => onPick(e)}>
                    View assessment →
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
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

  async function submit(e) {
    e.preventDefault();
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
      <button className="link-btn" onClick={onBack}>Back to exams</button>
      <h1 className="page-title" style={{ marginTop: 12 }}>{exam.title}</h1>
      {exam.description && <p className="lead" style={{ marginBottom: 8 }}>{exam.description}</p>}
      <p className="lead">
        {exam.question_count} questions {exam.total_timer ? `in ${exam.duration_min} minutes` : 'without a total time limit'},{' '}
        {fmtNum(exam.question_count * exam.marks_correct)} marks in total.
        {exam.pass_percent > 0 ? ` Pass mark: ${fmtNum(exam.pass_percent)}%.` : ''}
      </p>

      <ul className="rules">
        {markingText(exam.marks_correct, exam.marks_negative).map((line) => (
          <li key={line}>{line}</li>
        ))}
        {exam.total_timer && <li>The timer starts when you press Start exam. It cannot be paused.</li>}
        <li>Pick an option and press Next to save it. A saved answer is locked.</li>
        <li>{exam.question_seconds > 0 ? `Each question has ${exam.question_seconds} seconds. Skipped and expired questions cannot be revisited.` : 'Press Next without picking to skip. You can return to skipped questions before time runs out.'}</li>
        {(exam.total_timer || exam.closes_at) && <li>The exam submits itself when the deadline is reached.</li>}
        {exam.closes_at && <li>This exam closes at {when(exam.closes_at)}. Your time ends then at the latest.</li>}
        {exam.detect_cheating && (
          <>
            <li>Stay on the exam screen. Switching tabs or windows is recorded and reported.</li>
            {exam.max_violations > 0 && (
              <li>After {exam.max_violations} warnings your exam is submitted automatically.</li>
            )}
            {exam.require_fullscreen && <li>The exam must be taken in full screen.</li>}
            <li>Copy, paste, right-click and developer shortcuts are disabled.</li>
          </>
        )}
      </ul>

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

  return (
    <div className={'exam-root' + (proctor.detect ? ' no-select' : '')}>
      {watermark && <div className="watermark" style={{ backgroundImage: watermark }} aria-hidden="true" />}

      <header className="exam-top">
        <div className="exam-top-inner">
          <div>
            <div className="exam-name">{initial.examTitle}</div>
            <div className="exam-progress">
              {q ? `Question ${timed ? initial.questionCursor + 1 : current + 1} of ${total}` : 'All questions answered'}
              {proctor.detect && violations > 0 && (
                <span className="warn-chip">
                  Warnings: {violations}{proctor.max > 0 ? ` of ${proctor.max}` : ''}
                </span>
              )}
            </div>
          </div>
          {timed && <div className="timer" role="timer">Question: {Number.isFinite(questionLeft) ? formatTime(questionLeft) : '…'}</div>}
          <div
            className={'timer' + (remaining < 5 * 60 * 1000 ? ' low' : '')}
            role="timer"
            aria-label="Time left"
          >
            {Number.isFinite(remaining) ? formatTime(remaining) : 'Untimed'}
          </div>
        </div>
      </header>

      <main className="exam-col">
        <section className="paper">
          <div className="progress-label"><span>Assessment progress</span><strong>{total ? Math.round(answeredCount / total * 100) : 0}%</strong></div><progress className="exam-meter" value={answeredCount} max={total || 1} aria-label="Saved answers" />
          {q ? (
            <>
              <h2 className="question"><MathText text={q.q} /></h2>
              <fieldset className="options" disabled={over || saving}>
                <legend className="sr-only">Answer options</legend>
                {q.options.map((option, pos) => (
                  <label key={option.i} className={'option' + (selected === option.i ? ' picked' : '')}>
                    <input
                      type="radio"
                      name={`q${q.id}`}
                      checked={selected === option.i}
                      onChange={() => setSelected(option.i)}
                    />
                    <span className="letter">{LETTERS[pos]}</span>
                    <span><MathText text={option.t} /></span>
                  </label>
                ))}
              </fieldset>
              <button className="btn primary" onClick={onNext} disabled={saving || over}>
                {saving ? 'Saving…' : selected === null ? 'Skip question →' : 'Save & continue →'}
              </button>
              <p className="hint">
                Next saves your pick and locks it. Press Next without picking to skip this question.
              </p>
            </>
          ) : (
            <div className="done">
              <h2>You have answered every question.</h2>
              <p>Submit now to see your marks, or wait for the timer to run out.</p>
              <button className="btn primary" onClick={() => setConfirming(true)} disabled={over}>
                Submit exam
              </button>
            </div>
          )}
          {message && <p className="notice" role="alert">{message}</p>}
        </section>

        <section className="sheet" aria-label="Answer sheet">
          <div className="sheet-head">
            <h2>Answer sheet</h2>
            <p className="counts">{answeredCount} answered, {open} left</p>
          </div>
          <ul className="legend">
            <li><span className="dot done" /> Answered (locked)</li>
            <li><span className="dot todo" /> Not answered (open)</li>
          </ul>
          <div className="bubbles">
            {questions.map((item, i) => {
              const isDone = answered[item.id] !== undefined;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={'bubble ' + (isDone ? 'done' : 'todo') + (i === current ? ' current' : '')}
                  disabled={timed || isDone || over}
                  onClick={() => goTo(i)}
                  aria-label={`Question ${i + 1}, ${isDone ? 'answered' : 'not answered'}`}
                  aria-current={i === current ? 'step' : undefined}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="sheet-foot">
            <p className="marking">{markingText(initial.markCorrect, initial.markNegative).join(' ')}</p>
            <button className="btn solid" onClick={() => setConfirming(true)} disabled={over}>
              Submit exam
            </button>
          </div>
        </section>
      </main>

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
      <main className="page">
        <h1 className="page-title">{state.examTitle}</h1>
        <p className="muted">Result for {state.studentName}</p>
        {state.submissionId && <div className="card"><label htmlFor="submission-id">Unique submission ID</label><input id="submission-id" className="input" readOnly value={state.submissionId} onFocus={e => e.target.select()} /><p className="help">Keep this reference for your instructor.</p></div>}
        <div className="result-summary"><div className="eyebrow">ASSESSMENT COMPLETE</div><p className="score">
          {fmtNum(state.score)} out of {fmtNum(state.totalMarks)}
        </p>
        <p className="score-sub">
          {fmtNum(state.percent)}%. {state.correct} correct, {state.wrong} wrong, {state.unanswered} not answered.{' '}
          {markingText(state.markCorrect, state.markNegative).slice(0, 2).join(' ')}
        </p>

        <div className="metric-grid">{[['Correct',state.correct],['Incorrect',state.wrong],['Unanswered',state.unanswered]].map(([label,value]) => <div className="metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></div>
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
