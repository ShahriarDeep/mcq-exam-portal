'use client';

import { useState } from 'react';
import MathText from '@/components/MathText';
import { useNumbering } from '@/components/NumberingProvider';

const LETTERS = 'ABCDEF';
const CSV_TEMPLATE = 'question,A,B,C,D,answer\nShe ___ to school every day.,go,goes,going,gone,B';
const TXT_TEMPLATE = '1. She ___ to school every day.\nA) go\nB) goes\nC) going\nD) gone\nAnswer: B';

function QuestionForm({ initial, busy, onSave, onCancel }) {
  const [text, setText] = useState(initial?.text || '');
  const [options, setOptions] = useState(initial?.options?.length ? initial.options : ['', '', '', '']);
  const [answer, setAnswer] = useState(initial ? initial.answer : 0);
  const [error, setError] = useState('');

  const setOpt = (i, v) => setOptions((o) => o.map((x, j) => (j === i ? v : x)));
  const addOpt = () => options.length < 6 && setOptions((o) => [...o, '']);
  function removeOpt(i) {
    if (options.length <= 2) return;
    setOptions((o) => o.filter((_, j) => j !== i));
    setAnswer((a) => (a === i ? 0 : a > i ? a - 1 : a));
  }

  function submit(e) {
    e.preventDefault();
    if (!text.trim()) return setError('Write the question text.');
    if (options.some((o) => !o.trim())) return setError('Fill in every option or remove the empty ones.');
    setError('');
    onSave({ text: text.trim(), options: options.map((o) => o.trim()), answer });
  }

  return (
    <form className="card" onSubmit={submit} style={{ marginBottom: 12 }}>
      <div className="field">
        <label>Question</label>
        <textarea className="input" value={text} maxLength={1500} onChange={(e) => setText(e.target.value)} />
      </div>
      {text.includes('$') && (
        <p className="help" style={{ marginTop: -4 }}>Preview: <MathText text={text} /></p>
      )}
      <p className="help">Write math between dollar signs, for example $\sqrt[3]{5}$ or $x^{2}+1$.</p>
      <div className="field" style={{ marginBottom: 8 }}>
        <span className="label">Options (tick the correct one)</span>
      </div>
      {options.map((o, i) => (
        <div className="opt-row" key={i}>
          <span className="letter">{LETTERS[i]}</span>
          <input
            className="input" value={o} maxLength={400} aria-label={`Option ${LETTERS[i]}`}
            onChange={(e) => setOpt(i, e.target.value)}
          />
          <label className="correct">
            <input type="radio" name="correct" checked={answer === i} onChange={() => setAnswer(i)} />
            Correct
          </label>
          {options.length > 2 && (
            <button type="button" className="btn ghost small" onClick={() => removeOpt(i)}>Remove</button>
          )}
        </div>
      ))}
      {options.length < 6 && (
        <button type="button" className="link-btn" onClick={addOpt}>Add another option</button>
      )}
      <div className="form-actions">
        <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save question'}</button>
        <button className="btn ghost" type="button" onClick={onCancel}>Cancel</button>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

export default function QuestionsTab({ examId, questions, attemptCount, call, reload }) {
  const { num, letter } = useNumbering();
  const [editing, setEditing] = useState(null); // null | 'new' | question id
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [importText, setImportText] = useState('');
  const [importName, setImportName] = useState('');
  const [replace, setReplace] = useState(false);
  const [importMsg, setImportMsg] = useState(null); // { ok, text, errors }

  const [copyMessage, setCopyMessage] = useState('');
  async function copyTemplate(template, label) {
    try {
      await navigator.clipboard.writeText(template);
      setCopyMessage(label + ' format copied.');
    } catch {
      setCopyMessage('Clipboard unavailable. Select and copy the example below manually.');
    }
  }

  async function saveQuestion(values, qid) {
    setBusy(true);
    setError('');
    try {
      if (qid) await call(`/api/admin/questions/${qid}`, { method: 'PATCH', body: values });
      else await call(`/api/admin/exams/${examId}/questions`, { method: 'POST', body: values });
      setEditing(null);
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(qid) {
    if (!window.confirm('Delete this question?')) return;
    try {
      await call(`/api/admin/questions/${qid}`, { method: 'DELETE' });
      await reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function removeAll() {
    if (!questions.length) return;
    if (!window.confirm(`Delete all ${questions.length} questions in this exam? This cannot be undone.`)) return;
    try {
      await call(`/api/admin/exams/${examId}/questions`, { method: 'DELETE' });
      await reload();
    } catch (e) {
      setError(e.message);
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportName(file.name);
    setImportText(await file.text());
    setImportMsg(null);
    e.target.value = '';
  }

  async function doImport() {
    if (replace && !window.confirm('This deletes all current questions in this exam first. Continue?')) return;
    setBusy(true);
    setImportMsg(null);
    try {
      const r = await call(`/api/admin/exams/${examId}/import`, {
        method: 'POST',
        body: { text: importText, filename: importName, replace },
      });
      setImportMsg({ ok: true, text: `Imported ${r.imported} questions.` });
      setImportText('');
      setImportName('');
      await reload();
    } catch (e) {
      setImportMsg({ ok: false, text: e.message, errors: e.data?.errors });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {attemptCount > 0 && (
        <p className="notice" style={{ marginTop: 0, marginBottom: 20 }}>
          Students have already taken this exam. Changing or deleting questions can make their saved answer sheets inaccurate.
        </p>
      )}

      <div className="card">
        <h2 style={{ fontSize: '1.0625rem', marginBottom: 6 }}>Import questions from a file</h2>
        <p className="help" style={{ marginBottom: 12 }}>
          Upload a .csv or .txt file, or paste the text below. Nothing is imported if any question has a problem.
        </p>
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={() => copyTemplate(TXT_TEMPLATE, 'TXT')}>Copy TXT question format</button>
          <button type="button" className="btn ghost" onClick={() => copyTemplate(CSV_TEMPLATE, 'CSV')}>Copy CSV question format</button>
        </div>
        {copyMessage && <p className="help" role="status">{copyMessage}</p>}
        <details className="formats" open>
          <summary>File formats</summary>
          <p>CSV: first row is the header. The last column is the answer letter.</p>
          <pre>{CSV_TEMPLATE}</pre>
          <p>TXT: question, options, then an Answer line. Numbering and blank lines are optional.</p>
          <pre>{TXT_TEMPLATE}</pre>
        </details>
        <div className="field">
          <label htmlFor="file">Choose a file</label>
          <input id="file" type="file" accept=".csv,.txt,text/csv,text/plain" onChange={onFile} />
          {importName && <span className="help">Loaded: {importName}</span>}
        </div>
        <div className="field">
          <label htmlFor="paste">Or paste the questions here</label>
          <textarea
            id="paste" className="input" rows={6} value={importText}
            onChange={(e) => { setImportText(e.target.value); setImportName(''); setImportMsg(null); }}
          />
        </div>
        <label className="check">
          <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
          <span>Replace all existing questions in this exam</span>
        </label>
        <button className="btn primary" onClick={doImport} disabled={busy || !importText.trim()}>
          {busy ? 'Importing…' : 'Import questions'}
        </button>
        {importMsg && (
          <div className={'notice' + (importMsg.ok ? ' ok' : '')} role="alert">
            {importMsg.text}
            {importMsg.errors && (
              <ul>{importMsg.errors.map((m, i) => <li key={i}>{m}</li>)}</ul>
            )}
          </div>
        )}
      </div>

      <div className="section-head">
        <h2>Questions ({questions.length})</h2>
        <div className="q-actions">
          {questions.length > 0 && (
            <button className="btn danger small" onClick={removeAll}>Delete all questions</button>
          )}
          {editing !== 'new' && (
            <button className="btn primary small" onClick={() => { setEditing('new'); setError(''); }}>Add question</button>
          )}
        </div>
      </div>
      {error && <p className="notice" role="alert" style={{ marginTop: 0, marginBottom: 12 }}>{error}</p>}

      {editing === 'new' && (
        <QuestionForm busy={busy} onSave={(v) => saveQuestion(v, null)} onCancel={() => setEditing(null)} />
      )}

      {questions.length === 0 && editing !== 'new' ? (
        <p className="muted">No questions yet. Add one above or import a file.</p>
      ) : (
        <ul className="q-list">
          {questions.map((q, i) =>
            editing === q.id ? (
              <li key={q.id}>
                <QuestionForm initial={q} busy={busy} onSave={(v) => saveQuestion(v, q.id)} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={q.id} className="q-item">
                <div className="q-head">
                  <p className="q-text">{num(i + 1, q.text)}. <MathText text={q.text} /></p>
                  <div className="q-actions">
                    <button className="btn ghost small" onClick={() => { setEditing(q.id); setError(''); }}>Edit</button>
                    <button className="btn danger small" onClick={() => remove(q.id)}>Delete</button>
                  </div>
                </div>
                <ul className="q-opts">
                  {q.options.map((o, j) => (
                    <li key={j} className={j === q.answer ? 'right' : ''}>
                      <b>{letter(j, q.text)}</b>
                      <span><MathText text={o} />{j === q.answer ? ' (correct)' : ''}</span>
                    </li>
                  ))}
                </ul>
              </li>
            )
          )}
        </ul>
      )}
    </>
  );
}
