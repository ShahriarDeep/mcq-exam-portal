'use client';

import Link from 'next/link';
import Dock from '@/components/Dock';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi, api, fmtNum } from '@/lib/client';
import StatusBadge from '@/components/StatusBadge';
import ExamEditor from './ExamEditor';

export default function AdminPage() {
  const [auth, setAuth] = useState(null); // null = checking, false = logged out, true = logged in
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    api('/api/admin/me').then(() => setAuth(true)).catch(() => setAuth(false));
  }, []);

  const onAuthLost = useCallback(() => setAuth(false), []);

  async function logout() {
    try {
      await api('/api/admin/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    setOpenId(null);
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
          <div className="brand">
            MCQ Exam Portal <span className="brand-tag">Admin</span>
          </div>
          <div className="header-actions">
            <Dock />
            <Link href="/" className="header-link">Student view</Link>
            <button className="btn ghost small" onClick={logout}>Log out</button>
          </div>
        </div>
      </header>
      <main className="page wide">
        {openId ? (
          <ExamEditor key={openId} id={openId} onBack={() => setOpenId(null)} onAuthLost={onAuthLost} />
        ) : (
          <Dashboard onOpen={setOpenId} onAuthLost={onAuthLost} />
        )}
      </main>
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
          <div className="header-actions"><Dock /><Link href="/" className="header-link">Student view</Link></div>
        </div>
      </header>
      <main className="page narrow">
        <h1 className="page-title">Admin login</h1>
        <p className="lead">Log in to manage exams, questions and results.</p>
        <form className="card" onSubmit={submit}>
          <div className="field">
            <label htmlFor="u">Username</label>
            <input
              id="u" className="input" value={username} autoComplete="username"
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="p">Password</label>
            <input
              id="p" type="password" className="input" value={password} autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn primary" type="submit" disabled={busy || !password}>
            {busy ? 'Checking…' : 'Log in'}
          </button>
          {error && <p className="notice" role="alert">{error}</p>}
        </form>
      </main>
    </>
  );
}

/* ------------------------------------------------------------------ */

function Dashboard({ onOpen, onAuthLost }) {
  const call = useMemo(() => adminApi(onAuthLost), [onAuthLost]);
  const [exams, setExams] = useState(null);
  const [title, setTitle] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const visible = (exams || []).filter(x => (filter === 'all' || x.status === filter) && x.title.toLowerCase().includes(query.toLowerCase().trim()));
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
      const data = await call('/api/admin/exams', { method: 'POST', body: { title } });
      onOpen(data.exam.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <>
      <section className="hero admin-hero"><div className="eyebrow">ADMIN WORKSPACE</div><h1>Assessment overview</h1><p>Manage your exams, questions and student performance in one place.</p></section>
      {exams && <div className="metric-grid admin-metrics">{[['Total exams',exams.length],['Published',exams.filter(x=>x.status==='published').length],['Questions',exams.reduce((n,x)=>n+Number(x.question_count||0),0)],['Attempts',exams.reduce((n,x)=>n+Number(x.attempt_count||0),0)]].map(([label,value])=><div className="metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>}
      <h2 className="section-title">Create an assessment</h2>
      <p className="lead">Create an exam, add its questions, then publish it so students can take it.</p>

      <form className="card" onSubmit={create} style={{ marginBottom: 24 }}>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="title">New exam title</label>
            <input
              id="title" className="input" value={title} maxLength={200}
              placeholder="For example: English grammar, set 1"
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div style={{ flex: 'none' }}>
            <button className="btn primary" type="submit" disabled={busy || !title.trim()}>
              {busy ? 'Creating…' : 'Create exam'}
            </button>
          </div>
        </div>
      </form>

      {error && <p className="notice" role="alert">{error}</p>}

      {exams === null ? (
        !error && <p className="muted">Loading…</p>
      ) : exams.length === 0 ? (
        <p className="muted">No exams yet. Create your first one above.</p>
      ) : (
        <><div className="section-head"><h2>Exam library</h2><button className="btn ghost small" onClick={load}>Refresh</button></div><div className="toolbar"><input type="search" className="input" aria-label="Search exam library" placeholder="Search exams…" value={query} onChange={e=>setQuery(e.target.value)}/><select className="input" aria-label="Filter exam status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></div>{!visible.length && <p className="card muted">No matching exams.</p>}<div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Exam</th>
                <th>Status</th>
                <th className="num">Questions</th>
                <th className="num">Minutes</th>
                <th>Marking</th>
                <th className="num">Attempts</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((x) => (
                <tr key={x.id}>
                  <td><strong>{x.title}</strong></td>
                  <td><StatusBadge status={x.status} /></td>
                  <td className="num">{x.question_count}</td>
                  <td className="num">{x.duration_min}</td>
                  <td>
                    +{fmtNum(x.marks_correct)}
                    {x.marks_negative > 0 ? `, -${fmtNum(x.marks_negative)}` : ', no negative'}
                  </td>
                  <td className="num">{x.attempt_count}</td>
                  <td className="num">
                    <button className="btn ghost small" onClick={() => onOpen(x.id)}>Manage</button>{' '}
                    <button className="btn ghost small" onClick={() => duplicateExam(x)}>Duplicate</button>{' '}
                    <button className="btn danger small" onClick={() => removeExam(x)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></>
      )}
    </>
  );
}
