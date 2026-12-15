'use client';

import { Fragment, useEffect, useState } from 'react';
import MathText from '@/components/MathText';
import { useNumbering } from '@/components/NumberingProvider';
import { stripLead } from '@/lib/numerals';

const LETTERS = 'ABCDEF';

export default function AnalysisTab({ exam, call }) {
  const { num, letter } = useNumbering();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [sort, setSort] = useState('order');
  const [open, setOpen] = useState(null);

  useEffect(() => {
    call(`/api/admin/exams/${exam.id}/analysis`).then(setData).catch((e) => setError(e.message));
  }, [call, exam.id]);

  if (!data) return error ? <p className="notice" role="alert">{error}</p> : <p className="muted">Loading…</p>;
  if (data.submitted === 0) return <p className="muted">Question analysis appears after students have submitted this exam.</p>;

  const items = [...data.items].sort((a, b) =>
    sort === 'hardest' ? (a.correctPct ?? 0) - (b.correctPct ?? 0) : a.number - b.number
  );

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <div>
          <h2>How each question performed</h2>
          <p className="help">Based on {data.submitted} submitted answer sheet{data.submitted === 1 ? '' : 's'}. Questions that most students get wrong may be too hard or unclear.</p>
        </div>
        <select className="input" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="order">Question order</option>
          <option value="hardest">Hardest first</option>
        </select>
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
                  <td>{it.number}</td>
                  <td>
                    <button className="link-btn" style={{ textAlign: 'left' }} onClick={() => setOpen(open === it.id ? null : it.id)}>
                      <MathText text={(() => { const t = stripLead(it.text); return t.length > 90 ? t.slice(0, 90) + '…' : t; })()} />
                    </button>
                  </td>
                  <td>
                    <div className="bar"><span className={it.correctPct < 40 ? 'low' : ''} style={{ width: `${it.correctPct}%` }} /></div>
                    <span className="help">{it.correctPct}%</span>
                  </td>
                  <td className="num">{it.wrong}</td>
                  <td className="num">{it.skipped}</td>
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
