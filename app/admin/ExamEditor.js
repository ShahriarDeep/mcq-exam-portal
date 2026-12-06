'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { adminApi } from '@/lib/client';
import StatusBadge from '@/components/StatusBadge';
import SettingsTab from './SettingsTab';
import QuestionsTab from './QuestionsTab';
import ResultsTab from './ResultsTab';
import AnalysisTab from './AnalysisTab';

export default function ExamEditor({ id, onBack, onAuthLost }) {
  const call = useMemo(() => adminApi(onAuthLost), [onAuthLost]);
  const [data, setData] = useState(null); // { exam, questions, attemptCount }
  const [tab, setTab] = useState('settings');
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [shareMessage, setShareMessage] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await call(`/api/admin/exams/${id}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [call, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeStatus(status) {
    if (!window.confirm(status === 'published' ? 'Publish this exam using its saved settings?' : 'Close this exam to new students? Existing results are kept.')) return;
    setPublishing(true);
    setError('');
    try {
      await call(`/api/admin/exams/${id}`, { method: 'PATCH', body: { status } });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setPublishing(false);
    }
  }

  if (!data) {
    return (
      <>
        <button className="link-btn" onClick={onBack}>All exams</button>
        {error ? <p className="notice" role="alert">{error}</p> : <p className="muted">Loading…</p>}
      </>
    );
  }

  const { exam, questions, attemptCount } = data;
  const shareUrl = `${window.location.origin}/?exam=EX-${exam.id}`;
  async function downloadQR() {
    try {
      const url = await QRCode.toDataURL(shareUrl, {width: 768, margin: 4, errorCorrectionLevel: 'M'});
      const a = document.createElement('a'); a.href = url; a.download = 'exam-EX-' + exam.id + '.png'; a.click();
    } catch { setShareMessage('Could not generate QR code. Try again.'); }
  }
  async function shareExam(native = false) {
    try {
      if (native && navigator.share) await navigator.share({ title: exam.title, url: shareUrl });
      else { await navigator.clipboard.writeText(shareUrl); setShareMessage('Exam link copied.'); }
    } catch (e) { if (e.name !== 'AbortError') setShareMessage('Select and copy the link manually.'); }
  }

  return (
    <>
      <button className="link-btn" onClick={onBack}>All exams</button>
      <div className="editor-head">
        <h1 className="page-title">{exam.title}</h1>
        <StatusBadge status={exam.status} />
        <span className="help">Exam code: {exam.exam_code || `EX-${exam.id}`}</span>
        <button className="btn ghost small" onClick={async () => { try { await navigator.clipboard.writeText(exam.exam_code || `EX-${exam.id}`); setError(''); } catch { setError('Copy the displayed exam code manually.'); } }}>Copy exam code</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="form-actions">
          {exam.status !== 'published' ? (
            <button className="btn primary" disabled={publishing || !questions.length} onClick={() => changeStatus('published')}>Publish exam</button>
          ) : (
            <button className="btn ghost" disabled={publishing} onClick={() => changeStatus('closed')}>Unpublish / close exam</button>
          )}
          <button className="btn ghost" onClick={() => setTab('questions')}>Manage questions</button>
        </div>
        <p className="help">{!questions.length ? 'Add at least one question before publishing.' : 'Publishing uses saved settings. Save any settings changes first. Scheduled opening and closing times still apply.'}</p>
        {error && <p className="notice" role="alert">{error}</p>}
      </div>
      <section className="card" style={{ marginBottom: 16 }}>
        <h2>Share examination</h2>
        <p className="help">Students can use this link when the exam is published and open. Access codes still apply.</p>
        <input className="input" aria-label="Direct exam link" readOnly value={shareUrl} onFocus={e => e.target.select()} />
        <div className="form-actions">
          <button className="btn primary" onClick={() => shareExam()}>Copy exam link</button>
          <button className="btn ghost" onClick={() => shareExam(true)}>Share exam</button>
          <button className="btn ghost" onClick={downloadQR}>Download QR code</button>
          <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(exam.title + '\n' + shareUrl)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        </div>
        {shareMessage && <p className="help" role="status">{shareMessage}</p>}
      </section>
      <div className="tabs" role="tablist">
        {[
          ['settings', 'Settings'],
          ['questions', `Questions (${questions.length})`],
          ['results', `Results (${attemptCount})`],
          ['analysis', 'Question analysis'],
        ].map(([key, label]) => (
          <button
            key={key} role="tab" className="tab" aria-selected={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'settings' && (
        <SettingsTab
          key={exam.status} exam={exam} questionCount={questions.length} call={call} reload={load} onDeleted={onBack}
        />
      )}
      {tab === 'questions' && (
        <QuestionsTab
          examId={exam.id} questions={questions} attemptCount={attemptCount} call={call} reload={load}
        />
      )}
      {tab === 'results' && <ResultsTab exam={exam} call={call} onChanged={load} />}
      {tab === 'analysis' && <AnalysisTab exam={exam} call={call} />}
    </>
  );
}
