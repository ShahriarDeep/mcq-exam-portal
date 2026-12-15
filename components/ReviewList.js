'use client';

import { useState } from 'react';
import MathText from './MathText';
import { useNumbering } from './NumberingProvider';
import { stripLead } from '@/lib/numerals';


// Shows every question with the chosen answer and the correct answer.
// Green = correct, red = wrong or not answered.
export default function ReviewList({ review }) {
  const { num, letter } = useNumbering();
  const [onlyWrong, setOnlyWrong] = useState(false);

  return (
    <>
      <label className="filter">
        <input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} />
        Show only wrong and unanswered questions
      </label>

      <ul className="review-list">
        {review.map((r, i) => {
          const ok = r.chosen === r.correct;
          if (onlyWrong && ok) return null;
          return (
            <li key={r.id ?? i} className={'review ' + (ok ? 'ok' : 'bad')}>
              <p className="review-q">
                {num(i + 1, r.q)}. <MathText text={stripLead(r.q)} />
              </p>
              <ul className="review-opts">
                {r.options.map((option, j) => {
                  let cls = '';
                  let note = '';
                  if (j === r.correct) { cls = 'is-correct'; note = 'Correct answer'; }
                  if (j === r.chosen && j !== r.correct) { cls = 'is-wrong'; note = 'Chosen answer'; }
                  if (j === r.chosen && j === r.correct) note = 'Chosen answer, correct';
                  return (
                    <li key={j} className={cls}>
                      <span className="letter">{letter(j, r.q)}</span>
                      <span><MathText text={option} /></span>
                      {note && <span className="note">{note}</span>}
                    </li>
                  );
                })}
              </ul>
              {r.chosen === null && <p className="skipped">Not answered.</p>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
