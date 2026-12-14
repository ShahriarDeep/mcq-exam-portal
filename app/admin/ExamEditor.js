'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { adminApi, fmtNum } from '@/lib/client';
import StatusBadge from '@/components/StatusBadge';
import SettingsTab from './SettingsTab';
import QuestionsTab from './QuestionsTab';
import ResultsTab from './ResultsTab';
import AnalysisTab from './AnalysisTab';

const TABS = [
  ['overview', 'Overview', '◎'],
  ['questions', 'Questions', '☰'],
  ['results', 'Results', '▤'],
  ['analysis', 'Analysis', '◔'],
  ['settings', 'Settings', '⚙'],
];

export default function ExamEditor({ id, onBack, onAuthLost }) {
  const call = useMemo(() => adminApi(onAuthLost), [onAuthLost]);
  const [data, setData] = useState(null); // { exam, questions, attemptCount }
  const [tab, setTab] = useState('overview');
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await call(`/api/admin/exams/${id}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [call, id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  async function changeStatus(status) {
    if (!window.confirm(status === 'published' ? 'Publish this exam using its saved settings?' : 'Close this exam to new students? Existing results are kept.')) return;
    setPublishing(true);
    setError('');
    try {
      await call(`/api/admin/exams/${id}`, { method: 'PATCH', body: { status } });
      await load();
      setToast(status === 'published' ? 'Exam published' : 'Exam closed');
    } catch (e) {
      setError(e.message);
    } finally {
      setPublishing(false);
    }
  }

  if (!data) {
    return (
      <>
        <button className="back-btn" onClick={onBack}>← All exams</button>
        {error ? <p className="notice" role="alert">{error}</p> : <div className="skeleton" style={{ minHeight: 160, borderRadius: 24, marginTop: 16 }} />}
      </>
    );
  }

  const { exam, questions, attemptCount } = data;
  const code = exam.exam_code;
  const shareUrl = `${window.location.origin}/?exam=${encodeURIComponent(code)}`;
  const totalMarks = questions.length * exam.marks_correct;

  async function copy(text, message) {
    try { await navigator.clipboard.writeText(text); setToast(message); } catch { setToast('Select and copy it manually'); }
  }
  async function downloadQR() {
    try {
      const url = await QRCode.toDataURL(shareUrl, { width: 768, margin: 4, errorCorrectionLevel: 'M' });
      const a = document.createElement('a'); a.href = url; a.download = 'exam-' + code + '.png'; a.click();
    } catch { setToast('Could not make the QR code'); }
  }
  async function nativeShare() {
    try {
      if (navigator.share) await navigator.share({ title: exam.title, url: shareUrl });
      else await copy(shareUrl, 'Link copied');
    } catch (e) { if (e.name !== 'AbortError') setToast('Select and copy the link manually'); }
  }

  const checks = [
    { ok: questions.length > 0, title: 'Questions added', text: questions.length ? `${questions.length} questions, ${fmtNum(totalMarks)} marks` : 'Add at least one question', go: 'questions' },
    { ok: exam.marks_correct > 0, title: 'Marking scheme', text: `+${fmtNum(exam.marks_correct)} per correct${exam.marks_negative > 0 ? `, −${fmtNum(exam.marks_negative)} per wrong` : ', no negative marking'}`, go: 'settings' },
    { ok: true, title: 'Timing', text: exam.total_timer ? `${exam.duration_min} minutes${exam.question_seconds > 0 ? `, ${exam.question_seconds}s per question` : ''}` : 'No time limit', go: 'settings' },
    { ok: exam.status === 'published', title: 'Published', text: exam.status === 'published' ? 'Students can take this exam' : 'Not visible to students yet', go: null },
  ];

  return (
    <>
      <button className="back-btn" onClick={onBack}>← All exams</button>

      <section className="editor-hero">
        <div className="editor-hero-main">
          <div className="editor-meta"><StatusBadge status={exam.status} /><button className="code-chip" onClick={() => copy(code, 'Exam code copied')} title="Copy exam code">{code} ⧉</button></div>
          <h1 className="page-title">{exam.title}</h1>
          {exam.description && <p className="muted">{exam.description}</p>}
        </div>
        <div className="editor-hero-actions">
          {exam.status !== 'published' ? (
            <button className="btn primary" disabled={publishing || !questions.length} onClick={() => changeStatus('published')}>Publish exam</button>
          ) : (
            <button className="btn ghost" disabled={publishing} onClick={() => changeStatus('closed')}>Close exam</button>
          )}
        </div>
      </section>

      <div className="tabs" role="tablist">
        {TABS.map(([key, label, icon]) => (
          <button key={key} role="tab" className="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            <span className="tab-ic" aria-hidden="true">{icon}</span>
            {label}
            {key === 'questions' && <em>{questions.length}</em>}
            {key === 'results' && <em>{attemptCount}</em>}
          </button>
        ))}
      </div>

      {error && <p className="notice" role="alert" style={{ marginTop: 0, marginBottom: 16 }}>{error}</p>}

      <div className="tab-panel" key={tab}>
        {tab === 'overview' && (
          <>
            <div className="stats">
              <div className="stat"><b>{questions.length}</b><span>Questions</span></div>
              <div className="stat"><b>{fmtNum(totalMarks)}</b><span>Total marks</span></div>
              <div className="stat"><b>{exam.total_timer ? exam.duration_min : '∞'}</b><span>{exam.total_timer ? 'Minutes' : 'No time limit'}</span></div>
              <div className="stat"><b>{attemptCount}</b><span>Attempts</span></div>
            </div>

            <div className="grid-2">
              <section className="card">
                <h2 className="card-title">Ready to publish?</h2>
                <ul className="checklist">
                  {checks.map((c) => (
                    <li key={c.title} className={c.ok ? 'ok' : 'todo'}>
                      <span className="check-ic">{c.ok ? '✓' : '!'}</span>
                      <div><b>{c.title}</b><small>{c.text}</small></div>
                      {c.go && <button className="link-btn" onClick={() => setTab(c.go)}>{c.ok ? 'Edit' : 'Fix'}</button>}
                    </li>
                  ))}
                </ul>
                {!!exam.opens_at || !!exam.closes_at ? (
                  <p className="help" style={{ marginTop: 12 }}>
                    {exam.opens_at ? `Opens ${new Date(exam.opens_at).toLocaleString()}. ` : ''}
                    {exam.closes_at ? `Closes ${new Date(exam.closes_at).toLocaleString()}.` : ''}
                  </p>
                ) : <p className="help" style={{ marginTop: 12 }}>No schedule: students can start as soon as the exam is published.</p>}
              </section>

              <section className="card">
                <h2 className="card-title">Share with students</h2>
                <p className="help" style={{ marginBottom: 10 }}>The link opens this exam directly. Access codes still apply.</p>
                <input className="input" aria-label="Direct exam link" readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
                <p className="help" style={{ marginTop: 8 }}>Students can also type the code <b className="mono">{code}</b> on the home page. {exam.listed ? 'This exam is also shown publicly.' : 'This exam is private: it is not listed publicly.'}</p>
                <div className="share-grid">
                  <button className="btn primary small" onClick={() => copy(shareUrl, 'Link copied')}>Copy link</button>
                  <button className="btn ghost small" onClick={nativeShare}>Share</button>
                  <button className="btn ghost small" onClick={downloadQR}>QR code</button>
                  <a className="btn ghost small" href={`https://wa.me/?text=${encodeURIComponent(exam.title + '\n' + shareUrl)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                </div>
              </section>
            </div>
          </>
        )}

        {tab === 'questions' && (
          <QuestionsTab examId={exam.id} questions={questions} attemptCount={attemptCount} call={call} reload={load} />
        )}
        {tab === 'results' && <ResultsTab exam={exam} call={call} onChanged={load} />}
        {tab === 'analysis' && <AnalysisTab exam={exam} call={call} />}
        {tab === 'settings' && (
          <SettingsTab key={exam.status} exam={exam} questionCount={questions.length} call={call} reload={load} onDeleted={onBack} />
        )}
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
