'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import MathText from '@/components/MathText';
import { useNumbering } from '@/components/NumberingProvider';
import { stripLead } from '@/lib/numerals';

// Truncate without cutting inside an inline $...$ or $$...$$ math expression.
function safePreview(raw, maxLen = 95) {
  const t = stripLead(raw);
  if (t.length <= maxLen) return t;
  const cut = t.slice(0, maxLen);
  const dollars = (cut.match(/\$/g) || []).length;
  if (dollars % 2 === 1) {
    const closeIdx = t.indexOf('$', maxLen);
    if (closeIdx !== -1 && closeIdx < maxLen + 80) return t.slice(0, closeIdx + 1) + (closeIdx + 1 < t.length ? '…' : '');
  }
  return cut + '…';
}

export default function AnalysisTab({ exam, call }) {
  const { letter } = useNumbering();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [sort, setSort] = useState('order');
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await call(`/api/admin/exams/${exam.id}/analysis`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [call, exam.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return error ? <p className="notice" role="alert">{error}</p> : <p className="muted">Loading…</p>;
  if (data.submitted === 0) return <p className="muted">Question analysis appears after students have submitted this exam.</p>;

  const items = [...data.items].sort((a, b) =>
    sort === 'hardest' ? (a.correctPct ?? 0) - (b.correctPct ?? 0) : a.number - b.number
  );

  return (
    <>
      {error && <p className="notice" role="alert" style={{ marginTop: 0, marginBottom: 14 }}>{error}</p>}
      <div className="section-head" style={{ marginTop: 0 }}>
        <div>
          <h2>How each question performed</h2>
          <p className="help">Based on {data.submitted} submitted answer sheet{data.submitted === 1 ? '' : 's'}. Questions with low accuracy may be too hard or unclear.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="input" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="order">Question order</option>
            <option value="hardest">Hardest first</option>
          </select>
          <button type="button" className="btn ghost small" onClick={load}>Refresh</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table stack">
          <thead>
            <tr>
              <th>#</th>
              <th>Question</th>
              <th style={{ minWidth: 150 }}>Answered correctly</th>
              <th className="num">Wrong</th>
              <th className="num">Skipped</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <Fragment key={it.id}>
                <tr>
                  <td data-label="#">{it.number}</td>
                  <td data-label="Question">
                    <button className="link-btn" style={{ textAlign: 'left' }} onClick={() => setOpen(open === it.id ? null : it.id)}>
                      <MathText text={safePreview(it.text)} />
                    </button>
                  </td>
                  <td data-label="Accuracy">
                    <div className="bar"><span className={it.correctPct < 40 ? 'low' : ''} style={{ width: `${it.correctPct}%` }} /></div>
                    <span className="help">{it.correctPct}%</span>
                  </td>
                  <td className="num" data-label="Wrong">{it.wrong}</td>
                  <td className="num" data-label="Skipped">{it.skipped}</td>
                </tr>
                {open === it.id && (
                  <tr>
                    <td />
                    <td colSpan={4}>
                      <ul className="q-opts">
                        {it.options.map((o, j) => (
                          <li key={j} className={j === it.answer ? 'right' : ''}>
                            <b>{letter(j, it.text)}</b>
                            <span><MathText text={o} /> ({it.counts[j]} chose this{j === it.answer ? ', correct' : ''})</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
