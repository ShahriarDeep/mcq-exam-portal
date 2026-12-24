'use client';

import { useState } from 'react';
import { RULES } from '@/lib/rules';
import { fmtNum } from '@/lib/client';

const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function makeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

const SUBS = [
  ['general', 'General'],
  ['marking', 'Marking'],
  ['timing', 'Timing'],
  ['access', 'Access'],
  ['policies', 'Policies'],
  ['instructions', 'Instructions'],
];

export default function SettingsTab({ exam, questionCount, call, reload, onDeleted }) {
  const [sub, setSub] = useState('general');
  const [f, setF] = useState(() => ({
    ref_mode: exam.ref_mode || 'optional',
    registration_fields: exam.registration_fields || [],
    title: exam.title,
    exam_code: exam.exam_code || '',
    listed: !!exam.listed,
    description: exam.description,
    status: exam.status,
    total_timer: exam.total_timer !== false,
    question_seconds: String(exam.question_seconds || 0),
    duration_min: String(exam.duration_min),
    marks_correct: String(exam.marks_correct),
    marks_negative: String(exam.marks_negative),
    pass_percent: String(exam.pass_percent),
    opens_at: toLocalInput(exam.opens_at),
    closes_at: toLocalInput(exam.closes_at),
    access_code: exam.access_code || '',
    detect_cheating: exam.detect_cheating,
    watermark: exam.watermark !== false,
    max_violations: String(exam.max_violations),
    require_fullscreen: exam.require_fullscreen,
    shuffle_questions: exam.shuffle_questions,
    shuffle_options: exam.shuffle_options,
    show_answers: exam.show_answers,
    allow_retake: exam.allow_retake,
    hidden_rules: exam.hidden_rules || [],
    custom_instructions: exam.custom_instructions || '',
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const set = (key, value) => {
    setF((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const cleanedFields = f.registration_fields.map((field) => ({
        ...field,
        options: field.type === 'select'
          ? (field.options || []).map((o) => o.trim()).filter(Boolean)
          : [],
      }));
      await call(`/api/admin/exams/${exam.id}`, {
        method: 'PATCH',
        body: {
          ref_mode: f.ref_mode,
          registration_fields: cleanedFields,
          title: f.title,
          ...(f.exam_code !== (exam.exam_code || '') ? { exam_code: f.exam_code } : {}),
          listed: f.listed,
          description: f.description,
          status: f.status,
          total_timer: f.total_timer,
          question_seconds: Number(f.question_seconds),
          duration_min: Number(f.duration_min),
          marks_correct: Number(f.marks_correct),
          marks_negative: Number(f.marks_negative || 0),
          pass_percent: Number(f.pass_percent || 0),
          opens_at: fromLocalInput(f.opens_at),
          closes_at: fromLocalInput(f.closes_at),
          access_code: f.access_code,
          detect_cheating: f.detect_cheating,
          watermark: f.watermark,
          max_violations: Number(f.max_violations || 0),
          require_fullscreen: f.require_fullscreen,
          shuffle_questions: f.shuffle_questions,
          shuffle_options: f.shuffle_options,
          show_answers: f.show_answers,
          allow_retake: f.allow_retake,
          hidden_rules: f.hidden_rules,
          custom_instructions: f.custom_instructions,
        },
      });
      setF((prev) => ({ ...prev, registration_fields: cleanedFields }));
      setSaved(true);
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this exam, all its questions and all student results? This cannot be undone.')) return;
    try {
      await call(`/api/admin/exams/${exam.id}`, { method: 'DELETE' });
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  const totalMarks = questionCount * (Number(f.marks_correct) || 0);
  const passMarks = (totalMarks * (Number(f.pass_percent) || 0)) / 100;

  return (
    <form className="card" onSubmit={save}>
      <div className="subnav" role="tablist" aria-label="Settings sections">
        {SUBS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={sub === key} onClick={() => setSub(key)}>{label}</button>
        ))}
      </div>
      <div className="settings-panel" key={sub}>
        {sub === 'general' && (
          <>
      <div className="field">
        <label htmlFor="s-title">Exam title</label>
        <input id="s-title" className="input" value={f.title} maxLength={200} onChange={(e) => set('title', e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="s-public-code">Exam code (you create it)</label>
        <div className="code-row">
          <input id="s-public-code" className="input mono" maxLength={40} value={f.exam_code} autoCapitalize="characters" spellCheck={false} onChange={(e) => set('exam_code', e.target.value.toUpperCase().replace(/\s/g, ''))} />
          <button type="button" className="btn ghost small" onClick={() => set('exam_code', makeCode())}>Generate</button>
        </div>
        <span className="help">Students type this code on the home page to find the exam. Use 3 to 40 letters, numbers or hyphens. Make it hard to guess; avoid 1, 2, 3 style codes.</span>
      </div>
      <label className="check">
        <input type="checkbox" checked={f.listed} onChange={(e) => set('listed', e.target.checked)} />
        <span><b>Show this exam on the public home page</b><br /><small className="muted">Off (recommended): only students who have the code can open it.</small></span>
      </label>
      <div className="field">
        <label htmlFor="s-desc">Description (shown to students)</label>
        <textarea id="s-desc" className="input" value={f.description} maxLength={2000} onChange={(e) => set('description', e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="s-status">Status</label>
        <select id="s-status" className="input" value={f.status} onChange={(e) => set('status', e.target.value)}>
          <option value="draft">Draft (students cannot see it)</option>
          <option value="published">Published (students can take it)</option>
          <option value="closed">Closed (hidden from students, results kept)</option>
        </select>
      </div>

          </>
        )}
        {sub === 'marking' && (
          <>
      <div className="row">
        <div className="field">
          <label htmlFor="s-mc">Marks for each correct answer</label>
          <input id="s-mc" className="input" type="number" min="0.01" step="any" value={f.marks_correct} onChange={(e) => set('marks_correct', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="s-mn">Negative marks for each wrong answer</label>
          <input id="s-mn" className="input" type="number" min="0" step="any" value={f.marks_negative} onChange={(e) => set('marks_negative', e.target.value)} />
          <span className="help">Use 0 for no negative marking. Unanswered questions always score 0.</span>
        </div>
        <div className="field">
          <label htmlFor="s-pp">Passing percentage</label>
          <input id="s-pp" className="input" type="number" min="0" max="100" step="any" value={f.pass_percent} onChange={(e) => set('pass_percent', e.target.value)} />
          <span className="help">Use 0 to show no pass or fail result.</span>
        </div>
      </div>
      <p className="help" style={{ marginBottom: 18 }}>
        {questionCount} questions, {fmtNum(totalMarks)} marks in total.
        {Number(f.pass_percent) > 0 && ` Students need at least ${fmtNum(passMarks)} marks (${fmtNum(Number(f.pass_percent))}%) to pass.`}
        {Number(f.marks_negative) > 0 && ` Each wrong answer takes away ${fmtNum(Number(f.marks_negative))}.`}
      </p>
      <fieldset className="group">
        <legend>After the exam</legend>
        <label className="check">
          <input type="checkbox" checked={f.show_answers} onChange={(e) => set('show_answers', e.target.checked)} />
          <span>Show correct answers to students after they finish (and include them in their PDF)</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={f.allow_retake} onChange={(e) => set('allow_retake', e.target.checked)} />
          <span>Allow the same student (same name and ID) to take the exam more than once</span>
        </label>
      </fieldset>
          </>
        )}
        {sub === 'timing' && (
          <>
      <div className="field"><label htmlFor="s-question-time">Time per question (seconds)</label><input id="s-question-time" className="input" type="number" min="0" max="3600" value={f.question_seconds} onChange={e => set('question_seconds', e.target.value)} /><span className="help">0 disables individual timing. Timed questions cannot be revisited.</span></div>
      <label className="check"><input type="checkbox" checked={f.total_timer} onChange={e => set('total_timer', e.target.checked)} /> <span>Enable total exam timer</span></label>
      <div className="row">
        <div className="field">
          <label htmlFor="s-dur">Time limit (minutes)</label>
          <input id="s-dur" disabled={!f.total_timer} className="input" type="number" min="1" max="600" value={f.duration_min} onChange={(e) => set('duration_min', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="s-open">Opens at (optional)</label>
          <input id="s-open" className="input" type="datetime-local" value={f.opens_at} onChange={(e) => set('opens_at', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="s-close">Closes at (optional)</label>
          <input id="s-close" className="input" type="datetime-local" value={f.closes_at} onChange={(e) => set('closes_at', e.target.value)} />
        </div>
      </div>
      {!f.total_timer && Number(f.question_seconds || 0) === 0 && !f.closes_at && (
        <p className="notice" style={{ marginTop: 0, marginBottom: 12 }}>
          No time limit or closing time is set — students will have unlimited time until they submit manually.
        </p>
      )}
      <p className="help">Times use this device&apos;s time zone. A student can start only between the opening and closing time, and every exam ends at the closing time at the latest.</p>
          </>
        )}
        {sub === 'access' && (
          <>
      <div className="field">
        <label htmlFor="s-code">Access code (optional)</label>
        <input id="s-code" className="input" value={f.access_code} maxLength={40} autoComplete="off" onChange={(e) => set('access_code', e.target.value)} />
        <span className="help">If set, students must type this code after entering the exam code.</span>
      </div>
      <fieldset className="group">
        <legend>Additional registration fields</legend>
        <p className="help">Name remains required for identification. Add up to 20 extra fields.</p>
        <div className="field">
          <label htmlFor="s-ref-mode">Roll number / ID</label>
          <select id="s-ref-mode" className="input" value={f.ref_mode} onChange={e=>set("ref_mode",e.target.value)}><option value="required">Required</option><option value="optional">Optional</option><option value="hidden">Hidden</option></select>
        </div>
        {f.registration_fields.map((field,i) => <div className="card" key={field.id} style={{marginBottom:12}}>
          <div className="field"><label htmlFor={`fl-${field.id}`}>Field label</label><input id={`fl-${field.id}`} className="input" required maxLength={80} value={field.label} onChange={e => set('registration_fields', f.registration_fields.map((x,j)=>j===i?{...x,label:e.target.value}:x))}/></div>
          <div className="field"><label htmlFor={`ft-${field.id}`}>Type</label><select id={`ft-${field.id}`} className="input" value={field.type} onChange={e=>set('registration_fields',f.registration_fields.map((x,j)=>j===i?{...x,type:e.target.value}:x))}>{['text','email','tel','number','date','textarea','select'].map(t=><option key={t}>{t}</option>)}</select></div>
          {field.type==='select' && <div className="field"><label htmlFor={`fo-${field.id}`}>Options (one per line)</label><textarea id={`fo-${field.id}`} className="input" value={(field.options||[]).join('\n')} onChange={e=>set('registration_fields',f.registration_fields.map((x,j)=>j===i?{...x,options:e.target.value.split('\n')}:x))}/></div>}
          <label className="check"><input type="checkbox" checked={field.required} onChange={e=>set('registration_fields',f.registration_fields.map((x,j)=>j===i?{...x,required:e.target.checked}:x))}/> <span>Required</span></label>
          <div className="form-actions">{[-1,1].map(step=><button key={step} type="button" className="btn ghost small" disabled={i+step<0||i+step>=f.registration_fields.length} onClick={()=>{const next=[...f.registration_fields]; [next[i],next[i+step]]=[next[i+step],next[i]]; set('registration_fields',next);}}>{step<0?'Move up':'Move down'}</button>)}<button type="button" className="btn danger small" onClick={()=>set('registration_fields',f.registration_fields.filter((_,j)=>j!==i))}>Remove field</button></div>
        </div>)}
        <button type="button" className="btn ghost small" style={{marginBottom:10}} disabled={f.registration_fields.length>=20} onClick={()=>set('registration_fields',[...f.registration_fields,{id:'field_'+Date.now().toString(36)+'_'+f.registration_fields.length,label:'',type:'text',required:false,options:[]}])}>+ Add registration field</button>
      </fieldset>
          </>
        )}
        {sub === 'policies' && (
          <>
      <fieldset className="group">
        <legend>Cheating protection</legend>
        <label className="check">
          <input type="checkbox" checked={f.detect_cheating} onChange={(e) => set('detect_cheating', e.target.checked)} />
          <span>
            Turn on cheating protection: record tab and window switches, and block copy, paste, right-click and
            developer shortcuts.
          </span>
        </label>
        {f.detect_cheating && (
          <>
            <div className="row">
              <div className="field">
                <label htmlFor="s-mv">Warnings before the exam is submitted automatically</label>
                <input id="s-mv" className="input" type="number" min="0" max="20" value={f.max_violations} onChange={(e) => set('max_violations', e.target.value)} />
                <span className="help">0 means warn and record only, never submit automatically.</span>
              </div>
            </div>
            <label className="check">
              <input type="checkbox" checked={f.require_fullscreen} onChange={(e) => set('require_fullscreen', e.target.checked)} />
              <span>Require full screen (leaving it counts as a warning; not available on iPhone browsers)</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={f.watermark} onChange={(e) => set('watermark', e.target.checked)} />
              <span><b>Show the student&apos;s name as a faint watermark</b><br /><small className="muted">It appears behind the questions. If a student photographs or screenshots the exam, the name shows where it came from.</small></span>
            </label>
          </>
        )}
        <label className="check">
          <input type="checkbox" checked={f.shuffle_questions} onChange={(e) => set('shuffle_questions', e.target.checked)} />
          <span>Shuffle the question order for each student</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={f.shuffle_options} onChange={(e) => set('shuffle_options', e.target.checked)} />
          <span>Shuffle the options of each question for each student</span>
        </label>
        <p className="help">
          These are deterrents, not a guarantee. A student can still use another device. Don&apos;t change these
          settings while students are taking the exam.
        </p>
      </fieldset>
          </>
        )}
        {sub === 'instructions' && (
          <>
        <fieldset className="group">
          <legend>Instructions students see before starting</legend>
          <p className="help">Untick a line to hide it. Your own instructions appear after these.</p>
          {RULES.map((r) => (
            <label className="check" key={r.key}>
              <input
                type="checkbox" checked={!f.hidden_rules.includes(r.key)}
                onChange={(e) => set('hidden_rules', e.target.checked ? f.hidden_rules.filter((k) => k !== r.key) : [...f.hidden_rules, r.key])}
              />
              <span>{r.label}</span>
            </label>
          ))}
          <div className="field">
            <label htmlFor="s-ci">Your own instructions (optional)</label>
            <textarea id="s-ci" className="input" maxLength={1500} value={f.custom_instructions} onChange={(e) => set('custom_instructions', e.target.value)} placeholder="One instruction per line" />
          </div>
        </fieldset>
          </>
        )}
      </div>

      <div className="settings-actions">
        <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
        <button className="btn danger" type="button" onClick={remove}>Delete exam</button>
        {saved && <span className="notice ok" role="status" style={{ margin: 0, padding: '8px 14px' }}>Saved.</span>}
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}
