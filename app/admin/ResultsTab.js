'use client';

import { useCallback, useEffect, useState } from 'react';
import { fmtNum } from '@/lib/client';
import ReviewList from '@/components/ReviewList';
import StatusBadge from '@/components/StatusBadge';
import { Histogram, Donut } from '@/components/Charts';

const fmtDate = (d) =>
  d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';

const csvText = (v) => {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(s)) s = "'" + s; // stops spreadsheet formulas in names
  return `"${s.replace(/"/g, '""')}"`;
};
const csvNum = (v) => (v === null || v === undefined ? '' : String(v));

function PassBadge({ passed }) {
  if (passed === null || passed === undefined) return <span className="muted">-</span>;
  return <span className={'badge ' + (passed ? 'pass' : 'fail')}>{passed ? 'Pass' : 'Fail'}</span>;
}

const END_TEXT = {
  submitted: 'Submitted by the student',
  time: 'Time ran out',
  violations: 'Auto-submitted after too many warnings',
};

export default function ResultsTab({ exam, call, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('latest');

  const load = useCallback(async () => {
    try {
      setData(await call(`/api/admin/exams/${exam.id}/attempts`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [call, exam.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function view(id) {
    try {
      setSheet(await call(`/api/admin/attempts/${id}`));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(a) {
    if (!window.confirm(`Delete the result and answer sheet of ${a.name}?`)) return;
    try {
      await call(`/api/admin/attempts/${a.id}`, { method: 'DELETE' });
      setSheet(null);
      await load();
      onChanged();
    } catch (e) {
      setError(e.message);
    }
  }

  function exportCsv() {
    const fields = new Map();
    for (const a of data.attempts) for (const [id,f] of Object.entries(a.registration || {})) fields.set(JSON.stringify([id,f.label]),f.label);
    const keys = [...fields.keys()];
    const head = [
      'Submission ID', 'Name', 'ID', 'Registration details', 'Status', 'Score', 'Total marks', 'Percentage', 'Result',
      'Correct', 'Wrong', 'Unanswered', 'Warnings', 'Started', 'Submitted', ...keys.map(k=>fields.get(k)),
    ];
    const lines = data.attempts.map((a) =>
      [
        csvText(a.id), csvText(a.name), csvText(a.ref), csvText(Object.values(a.registration || {}).map(f => `${f.label}: ${f.value}`).join('; ')), csvText(a.status === 'submitted' ? 'Submitted' : 'In progress'),
        csvNum(a.score), csvNum(a.totalMarks), csvNum(a.percent),
        csvText(a.passed === null || a.passed === undefined ? '' : a.passed ? 'Pass' : 'Fail'),
        csvNum(a.correct), csvNum(a.wrong), csvNum(a.unanswered), csvNum(a.violations),
        csvText(fmtDate(a.startedAt)), csvText(fmtDate(a.finishedAt)), ...keys.map(k=>{const [id,label]=JSON.parse(k);const f=a.registration?.[id];return csvText(f?.label===label?f.value:'');}),
      ].join(',')
    );
    const csv = '\uFEFF' + [head.map(csvText).join(','), ...lines].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exam.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exam'}-results.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function downloadPdf(endpoint, fallbackName) {
    setError('');
    try {
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (res.status === 401) {
        setError('Your session expired. Please log in again.');
        await call('/api/admin/me').catch(() => {});
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || 'Could not download PDF.');
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = fallbackName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.message);
    }
  }

  if (!data) {
    return error ? <p className="notice" role="alert">{error}</p> : <p className="muted">Loading…</p>;
  }

  const done = data.attempts.filter((a) => a.status === 'submitted');
  const percents = done.map((a) => a.percent);
  const avg = percents.length ? percents.reduce((s, v) => s + v, 0) / percents.length : null;
  const hasPass = exam.pass_percent > 0;
  const passCount = done.filter((a) => a.passed === true).length;

  const rows = data.attempts.filter(a => [a.id,a.name,a.ref,...Object.values(a.registration || {}).map(f=>f.value)].some(v=>String(v??'').toLowerCase().includes(query.trim().toLowerCase()))).sort((a, b) =>
    sort === 'score'
      ? (b.score ?? -Infinity) - (a.score ?? -Infinity)
      : new Date(b.startedAt) - new Date(a.startedAt)
  );

  return (
    <>
      {error && <p className="notice" role="alert" style={{ marginTop: 0, marginBottom: 16 }}>{error}</p>}

      {sheet && (
        <div className="card sheet-view">
          <div className="section-head" style={{ margin: 0 }}>
            <div>
              <h2>{sheet.name}{sheet.ref ? ` (${sheet.ref})` : ''}</h2>
              <p className="muted">
                {sheet.status === 'submitted' ? `Submitted ${fmtDate(sheet.finishedAt)}` : 'Still in progress'}
                {sheet.endReason ? `. ${END_TEXT[sheet.endReason] || ''}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn ghost small" onClick={() => downloadPdf(`/api/admin/attempts/${sheet.id}/pdf`, `result-${sheet.id}.pdf`)}>Download PDF</button>
              <button className="btn ghost small" onClick={() => setSheet(null)}>Close</button>
            </div>
          </div>
          <p className="help">Submission ID: {sheet.id}</p>
          {Object.entries(sheet.registration || {}).map(([id,f])=><p key={id}><strong>{f.label}:</strong> {f.value}</p>)}
          <p className="score">{fmtNum(sheet.score)} out of {fmtNum(sheet.totalMarks)}</p>
          <p className="score-sub" style={{ marginBottom: 12 }}>
            {fmtNum(sheet.percent)}%. {sheet.correct} correct, {sheet.wrong} wrong, {sheet.unanswered} not answered.
            {' '}Marking: plus {fmtNum(sheet.markCorrect)} per correct
            {sheet.markNegative > 0 ? `, minus ${fmtNum(sheet.markNegative)} per wrong.` : ', no negative marking.'}
          </p>
          {sheet.passed !== null && (
            <p className={'verdict ' + (sheet.passed ? 'pass' : 'fail')} style={{ marginBottom: 12 }}>
              {sheet.passed ? 'Passed' : 'Not passed'}
              <span> (pass mark {fmtNum(sheet.passPercent)}%)</span>
            </p>
          )}
          <p className="help">
            Cheating protection: {sheet.flags.tab_switch || 0} tab or window switches,{' '}
            {sheet.flags.fullscreen_exit || 0} full screen exits,{' '}
            {(sheet.flags.copy || 0) + (sheet.flags.paste || 0) + (sheet.flags.context_menu || 0) + (sheet.flags.blocked_key || 0)}{' '}
            blocked copy, paste or shortcut attempts.
          </p>
          <ReviewList review={sheet.review} />
        </div>
      )}

      <div className="stats">
        <div className="stat"><b>{done.length}</b><span>Submitted</span></div>
        <div className="stat"><b>{data.attempts.length - done.length}</b><span>In progress</span></div>
        <div className="stat"><b>{avg === null ? '-' : `${fmtNum(avg)}%`}</b><span>Average</span></div>
        <div className="stat"><b>{percents.length ? `${fmtNum(Math.max(...percents))}%` : '-'}</b><span>Highest</span></div>
        <div className="stat"><b>{percents.length ? `${fmtNum(Math.min(...percents))}%` : '-'}</b><span>Lowest</span></div>
      </div>

      {done.length > 0 && (
        <div className="grid-2 charts">
          <section className="card">
            <h2 className="card-title">Score distribution</h2>
            <p className="help">Number of students in each 10% band.</p>
            <Histogram values={percents} passPercent={hasPass ? exam.pass_percent : 0} />
          </section>
          {hasPass && (
            <section className="card donut-card">
              <h2 className="card-title">Pass rate</h2>
              <Donut percent={(passCount / done.length) * 100} label={`${passCount} of ${done.length} passed`} tone="pass" />
              <p className="help">Pass mark {fmtNum(exam.pass_percent)}%</p>
            </section>
          )}
        </div>
      )}

      <div className="section-head" style={{ marginTop: 8 }}>
        <h2>Answer sheets ({rows.length} of {data.attempts.length})</h2>
        <input className="input" style={{ maxWidth: 340 }} type="search" aria-label="Search submissions" placeholder="Search ID, name, roll or registration…" value={query} onChange={e=>setQuery(e.target.value)}/>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="input" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="latest">Latest first</option>
            <option value="score">Highest score first</option>
          </select>
          <button className="btn ghost small" onClick={load}>Refresh</button>
          <button className="btn ghost small" onClick={exportCsv} disabled={!data.attempts.length}>Download CSV</button>
          <button type="button" className="btn primary small" onClick={() => downloadPdf(`/api/admin/exams/${exam.id}/report`, `${exam.title}-results-report.pdf`)}>Download PDF report</button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="muted">No matching submissions.</p>
      ) : (
        <div className="table-wrap">
          <table className="table stack">
            <thead>
              <tr>
                <th>Name</th>
                <th>ID</th><th>Submission ID</th>
                <th className="num">Score</th>
                <th className="num">%</th>
                <th>Result</th>
                <th className="num">Warnings</th>
                <th>Status</th>
                <th>Started</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td data-label="Name"><strong>{a.name}</strong></td>
                  <td data-label="Roll / ID">{a.ref}</td><td data-label="Submission" className="mono" style={{fontSize:'0.78rem', overflowWrap:'anywhere'}}>{a.id}</td>
                  <td className="num" data-label="Score">
                    {a.score === null ? '-' : `${fmtNum(a.score)} / ${fmtNum(a.totalMarks)}`}
                  </td>
                  <td className="num" data-label="Percent">{a.percent === null ? '-' : `${fmtNum(a.percent)}%`}</td>
                  <td data-label="Result"><PassBadge passed={a.passed} /></td>
                  <td className="num" data-label="Warnings">{a.violations}</td>
                  <td data-label="Status"><StatusBadge status={a.status} /></td>
                  <td data-label="Started">{fmtDate(a.startedAt)}</td>
                  <td>
                    <div className="actions">
                      <button className="btn ghost small" onClick={() => view(a.id)}>Answer sheet</button>
                      <button type="button" className="btn ghost small" onClick={() => downloadPdf(`/api/admin/attempts/${a.id}/pdf`, `result-${a.id}.pdf`)}>PDF</button>
                      <button className="btn danger small" onClick={() => remove(a)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
