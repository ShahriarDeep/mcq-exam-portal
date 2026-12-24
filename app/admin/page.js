'use client';

import Link from 'next/link';
import Dock from '@/components/Dock';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi, api, fmtNum } from '@/lib/client';
import StatusBadge from '@/components/StatusBadge';
import CountUp from '@/components/CountUp';
import ExamEditor from './ExamEditor';

export default function AdminPage() {
  const [auth, setAuth] = useState(null); // null = checking, false = logged out, true = logged in
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    const param = Number(new URLSearchParams(window.location.search).get('exam'));
    if (Number.isInteger(param) && param > 0) setOpenId(param);
    api('/api/admin/me').then(() => setAuth(true)).catch(() => setAuth(false));
  }, []);

  const selectExam = useCallback((id) => {
    setOpenId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('exam', String(id));
    else url.searchParams.delete('exam');
    window.history.replaceState(null, '', url.pathname + url.search);
  }, []);

  const onAuthLost = useCallback(() => setAuth(false), []);

  async function logout() {
    try {
      await api('/api/admin/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    selectExam(null);
    setAuth(false);
  }

  if (auth === null) {
    return (
      <main className="page">
        <p className="muted">Loading…</p>
      </main>
    );
  }

  if (!auth) return <Login onDone={() => setAuth(true)} />;

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <div className="brand">MCQ<span className="hide-sm"> Exam</span> Portal <span className="brand-tag hide-sm">Studio</span></div>
          <div className="header-actions">
            <Dock />
            <Link href="/" className="header-link hide-sm">Student view</Link>
            <button className="btn ghost small" onClick={logout}>Log out</button>
          </div>
        </div>
      </header>
      <div className="admin-shell">
        <aside className="admin-rail" aria-label="Admin navigation">
          <button
            type="button"
            className={'rail-link' + (!openId ? ' active' : '')}
            onClick={() => selectExam(null)}
          >
            <span>☰</span> All exams
          </button>
          {openId && (
            <button type="button" className="rail-link active">
              <span>✎</span> Exam editor #{openId}
            </button>
          )}
          <Link href="/" className="rail-link">
            <span>↗</span> Student portal
          </Link>
          <button type="button" className="rail-link" onClick={logout} style={{ marginTop: 'auto' }}>
            <span>→</span> Sign out
          </button>
        </aside>
        <main className="page wide" style={{ width: '100%' }}>
          {openId ? (
            <ExamEditor key={openId} id={openId} onBack={() => selectExam(null)} onAuthLost={onAuthLost} />
          ) : (
            <Dashboard onOpen={selectExam} onAuthLost={onAuthLost} />
          )}
        </main>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */

function Login({ onDone }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/login', { method: 'POST', body: { username, password } });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <div className="brand">MCQ Exam Portal</div>
          <div className="header-actions"><Dock /><Link href="/" className="header-link hide-sm">Student view</Link></div>
        </div>
      </header>
      <div className="login-split">
        <aside className="login-aside hide-sm">
          <p className="eyebrow-sm">Instructor Studio</p>
          <h2>Create, proctor, and grade in one workspace.</h2>
          <p>
            Import CSV or Bengali TXT papers, set negative marking and per-question timers, monitor integrity logs, and export Unicode PDF reports.
          </p>
        </aside>
        <main className="login-wrap">
          <form className="login-card" onSubmit={submit}>
            <span className="login-logo" aria-hidden="true">✓</span>
            <h1>Sign in</h1>
            <p className="muted">Enter your instructor credentials to continue.</p>
            <div className="field">
              <label htmlFor="u">Username</label>
              <input id="u" className="input" value={username} autoComplete="username" onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="p">Password</label>
              <input id="p" type="password" className="input" value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} />
            </div>
            <button className="btn primary" style={{ width: '100%' }} type="submit" disabled={busy || !password}>
              {busy ? 'Checking…' : 'Sign in →'}
            </button>
            {error && <p className="notice" role="alert">{error}</p>}
          </form>
        </main>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */

function Dashboard({ onOpen, onAuthLost }) {
  const call = useMemo(() => adminApi(onAuthLost), [onAuthLost]);
  const [exams, setExams] = useState(null);
  const [title, setTitle] = useState('');
  const [newCode, setNewCode] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const qNorm = query.toLowerCase().trim();
  const visible = (exams || []).filter((x) => {
    if (filter !== 'all' && x.status !== filter) return false;
    if (!qNorm) return true;
    return (
      String(x.title || '').toLowerCase().includes(qNorm) ||
      String(x.exam_code || '').toLowerCase().includes(qNorm)
    );
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await call('/api/admin/exams');
      setExams(data.exams);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [call]);

  useEffect(() => {
    load();
  }, [load]);

  async function removeExam(x) {
    if (!window.confirm(`Delete "${x.title}", all its questions and all student results? This cannot be undone.`)) return;
    try {
      await call(`/api/admin/exams/${x.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function duplicateExam(x) {
    try {
      await call(`/api/admin/exams/${x.id}/duplicate`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await call('/api/admin/exams', { method: 'POST', body: { title, code: newCode } });
      onOpen(data.exam.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const total = (exams || []).length;
  const published = (exams || []).filter((x) => x.status === 'published').length;
  const questionsTotal = (exams || []).reduce((n, x) => n + Number(x.question_count || 0), 0);
  const attemptsTotal = (exams || []).reduce((n, x) => n + Number(x.attempt_count || 0), 0);
  const FILTERS = [['all', 'All'], ['published', 'Published'], ['draft', 'Drafts'], ['closed', 'Closed']];

  return (
    <>
      <section className="admin-welcome">
        <div>
          <p className="eyebrow-sm">{greeting}</p>
          <h1 className="page-title">Your exams</h1>
          <p className="muted">Create, publish and review everything from here.</p>
        </div>
      </section>

      {exams && (
        <div className="stats bento">
          {[['Exams', total], ['Published', published], ['Questions', questionsTotal], ['Attempts', attemptsTotal]].map(([label, value], i) => (
            <div className="stat" key={label} style={{ '--i': i }}><b><CountUp value={value} decimals={0} duration={800} /></b><span>{label}</span></div>
          ))}
        </div>
      )}

      <form className="create-bar" onSubmit={create}>
        <input
          id="title" className="input" value={title} maxLength={200} aria-label="New exam title"
          placeholder="New exam title"
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          className="input mono code-mini" value={newCode} maxLength={40} aria-label="Exam code (optional)" autoCapitalize="characters" spellCheck={false}
          placeholder="Code (auto)" onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/\s/g, ''))}
        />
        <button className="btn primary" type="submit" disabled={busy || !title.trim()}>{busy ? 'Creating…' : '＋ Create exam'}</button>
      </form>

      {error && <p className="notice" role="alert">{error}</p>}

      {exams === null ? (
        !error && <ul className="admin-cards">{[0, 1, 2].map((k) => <li key={k} className="admin-card skeleton" style={{ '--i': k }} />)}</ul>
      ) : exams.length === 0 ? (
        <div className="empty"><span aria-hidden="true">📝</span><h2>No exams yet</h2><p>Name your first exam above, then add questions and publish it.</p></div>
      ) : (
        <>
          <div className="toolbar" style={{ marginTop: 22 }}>
            <input type="search" className="input" aria-label="Search exams" placeholder="Search exams" value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="chips" role="group" aria-label="Filter by status">
              {FILTERS.map(([key, label]) => (
                <button key={key} type="button" className="chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
              ))}
              <button type="button" className="chip" onClick={load}>↻ Refresh</button>
            </div>
          </div>
          {!visible.length && <p className="card muted" style={{ marginTop: 16 }}>No matching exams.</p>}
          <ul className="admin-cards">
            {visible.map((x, idx) => (
              <li key={x.id} className="admin-card" style={{ '--i': idx }}>
                <div className="ac-top"><StatusBadge status={x.status} /><span className="ac-code mono" title="Exam code">{x.exam_code}{x.listed ? ' · public' : ' · private'}</span></div>
                <h3>{x.title}</h3>
                <div className="facts">
                  <span className="fact">{x.question_count} questions</span>
                  <span className="fact">{x.total_timer === false ? 'No time limit' : `${x.duration_min} min`}</span>
                  <span className="fact">{x.attempt_count} attempts</span>
                </div>
                <p className="exam-meta">+{fmtNum(x.marks_correct)}{x.marks_negative > 0 ? `, −${fmtNum(x.marks_negative)} per wrong` : ', no negative marking'}</p>
                <div className="ac-actions">
                  <button className="btn primary small" onClick={() => onOpen(x.id)}>Manage</button>
                  <button className="btn ghost small" onClick={() => duplicateExam(x)}>Duplicate</button>
                  <button className="btn danger small" onClick={() => removeExam(x)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
