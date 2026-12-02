'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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

  if (!data) {
    return (
      <>
        <button className="link-btn" onClick={onBack}>All exams</button>
        {error ? <p className="notice" role="alert">{error}</p> : <p className="muted">Loading…</p>}
      </>
    );
  }

  const { exam, questions, attemptCount } = data;

  return (
    <>
      <button className="link-btn" onClick={onBack}>All exams</button>
      <div className="editor-head">
        <h1 className="page-title">{exam.title}</h1>
        <StatusBadge status={exam.status} />
      </div>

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
          exam={exam} questionCount={questions.length} call={call} reload={load} onDeleted={onBack}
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
