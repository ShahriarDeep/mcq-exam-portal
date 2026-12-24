import { RULE_KEYS } from './rules.js';
import { rngFrom, shuffled } from './shuffle.js';

export function toId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

const round2 = (n) => Math.round(n * 100) / 100;

/* ---------- marks, percentage, pass / fail ---------- */

export function percentOf(score, totalMarks) {
  if (!(totalMarks > 0) || score === null || score === undefined) return 0;
  return Math.max(0, round2((score / totalMarks) * 100)); // never shown below 0%
}

// true = passed, false = failed, null = no pass mark set
export function passFlag(percent, passPercent) {
  return passPercent > 0 ? percent >= passPercent : null;
}

/* ---------- reading ---------- */

export async function getQuestions(sql, examId) {
  return sql`SELECT id, position, text, options, answer FROM questions WHERE exam_id = ${examId} ORDER BY position, id`;
}

export async function getExam(sql, examId) {
  const rows = await sql`SELECT * FROM exams WHERE id = ${examId}`;
  return rows[0] || null;
}

/* ---------- grading ---------- */

// answers: { [questionId]: chosenIndex }
export function gradeAnswers(questions, answers, markCorrect, markNegative) {
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;
  const safe = answers || {};
  const review = questions.map((q) => {
    const v = safe[String(q.id)];
    const chosen = v === undefined || v === null ? null : Number(v);
    if (chosen === null) unanswered++;
    else if (chosen === q.answer) correct++;
    else wrong++;
    return { id: q.id, q: q.text, options: q.options, chosen, correct: q.answer };
  });
  return {
    correct,
    wrong,
    unanswered,
    total: questions.length,
    score: round2(correct * markCorrect - wrong * markNegative),
    totalMarks: round2(questions.length * markCorrect),
    review,
  };
}

export const isExpired = (attempt) => attempt.ends_at != null && Date.now() >= new Date(attempt.ends_at).getTime();

export async function hasAttempts(sql, examId) {
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM attempts WHERE exam_id = ${examId}`;
  return n > 0;
}

// Locks an attempt and stores its marks. reason: 'submitted' | 'time' | 'violations'.
// Safe to call more than once. Pass preloadedQuestions to avoid N+1 queries.
export async function finalizeAttempt(sql, attempt, reason, preloadedQuestions = null) {
  if (attempt.finished_at) return attempt;
  const why = reason || (isExpired(attempt) ? 'time' : 'submitted');
  const questions = preloadedQuestions ?? (await getQuestions(sql, attempt.exam_id));
  const g = gradeAnswers(questions, attempt.answers, attempt.mark_correct, attempt.mark_negative);
  const finishedAt = new Date(
    attempt.ends_at == null ? Date.now() : Math.min(Date.now(), new Date(attempt.ends_at).getTime())
  ).toISOString();
  const rows = await sql`
    UPDATE attempts
    SET finished_at = ${finishedAt}::timestamptz,
        end_reason = ${why}::text,
        score = ${g.score}::float8,
        correct = ${g.correct}::int,
        wrong = ${g.wrong}::int,
        unanswered = ${g.unanswered}::int,
        total = ${g.total}::int
    WHERE id = ${attempt.id} AND finished_at IS NULL
    RETURNING *`;
  if (rows[0]) return rows[0];
  const again = await sql`SELECT * FROM attempts WHERE id = ${attempt.id}`;
  return again[0];
}

// Finalizes all expired attempts for an exam (both total-timer and abandoned per-question-timer attempts)
// while fetching the exam's questions only once.
export async function finalizeExpiredForExam(sql, examId) {
  const nowIso = new Date().toISOString();
  const expired = await sql`
    SELECT * FROM attempts
    WHERE exam_id = ${examId}
      AND finished_at IS NULL
      AND (
        (ends_at IS NOT NULL AND ends_at <= ${nowIso}::timestamptz)
        OR (
          question_seconds > 0
          AND question_deadline IS NOT NULL
          AND question_deadline <= ${nowIso}::timestamptz
          AND (
            question_cursor + FLOOR(EXTRACT(EPOCH FROM (${nowIso}::timestamptz - question_deadline)) / question_seconds)::int + 1
          ) >= jsonb_array_length(question_order)
        )
      )`;
  if (!expired.length) return;
  const questions = await getQuestions(sql, examId);
  for (const a of expired) {
    await finalizeAttempt(sql, a, 'time', questions);
  }
}

/* ---------- what the student's browser sees ---------- */

export async function buildState(sql, attemptId) {
  if (!attemptId) return { status: 'none' };
  const found = await sql`SELECT * FROM attempts WHERE id = ${attemptId}`;
  let attempt = found[0];
  if (!attempt) return { status: 'none' };

  const exam = await getExam(sql, attempt.exam_id);
  if (!exam) return { status: 'none' };

  if (!attempt.finished_at && isExpired(attempt)) {
    attempt = await finalizeAttempt(sql, attempt, 'time');
  }

  if (!attempt.finished_at && attempt.question_seconds > 0 && attempt.question_deadline) {
    const rows = await sql`UPDATE attempts SET
      question_cursor = LEAST(jsonb_array_length(question_order), question_cursor + FLOOR(EXTRACT(EPOCH FROM (clock_timestamp() - question_deadline)) / question_seconds)::int + 1),
      question_deadline = question_deadline + (FLOOR(EXTRACT(EPOCH FROM (clock_timestamp() - question_deadline)) / question_seconds)::int + 1) * question_seconds * interval '1 second'
      WHERE id = ${attemptId} AND finished_at IS NULL AND question_seconds > 0 AND question_deadline <= clock_timestamp() AND question_cursor < jsonb_array_length(question_order) RETURNING *`;
    attempt = rows[0] || (await sql`SELECT * FROM attempts WHERE id = ${attemptId}`)[0];
    if (!attempt.finished_at && attempt.question_cursor >= (attempt.question_order?.length ?? 0)) {
      attempt = await finalizeAttempt(sql, attempt, 'time');
    }
  }
  const questions = await getQuestions(sql, attempt.exam_id);
  const base = {
    submissionId: attempt.id,
    examTitle: exam.title,
    studentName: attempt.student_name,
    markCorrect: attempt.mark_correct,
    markNegative: attempt.mark_negative,
  };

  if (attempt.finished_at) {
    const g = gradeAnswers(questions, attempt.answers, attempt.mark_correct, attempt.mark_negative);
    const total = attempt.total ?? g.total;
    const score = attempt.score ?? g.score;
    const totalMarks = round2(total * attempt.mark_correct);
    const percent = percentOf(score, totalMarks);
    return {
      status: 'finished',
      ...base,
      score,
      totalMarks,
      percent,
      passPercent: exam.pass_percent,
      passed: passFlag(percent, exam.pass_percent),
      correct: attempt.correct ?? g.correct,
      wrong: attempt.wrong ?? g.wrong,
      unanswered: attempt.unanswered ?? g.unanswered,
      total,
      endReason: attempt.end_reason,
      showAnswers: exam.show_answers,
      // Correct answers only go to the browser if the admin allows it.
      review: exam.show_answers ? g.review : null,
    };
  }

  const answered = {};
  for (const [qid, choice] of Object.entries(attempt.answers || {})) answered[qid] = Number(choice);

  // Each option carries its original index (i), so shuffling never changes the marking.
  // Seeding per question ensures adding/removing another question never shifts option order.
  let list = questions.map((q) => {
    const opts = q.options.map((t, i) => ({ i, t }));
    return {
      id: q.id,
      q: q.text,
      options: exam.shuffle_options ? shuffled(opts, rngFrom(`${attempt.id}:${q.id}`)) : opts,
    };
  });
  if (exam.shuffle_questions) {
    const orderIds = Array.isArray(attempt.question_order) && attempt.question_order.length
      ? attempt.question_order
      : null;
    if (orderIds) {
      const byId = new Map(list.map((q) => [q.id, q]));
      const ordered = orderIds.map((id) => byId.get(id)).filter(Boolean);
      for (const q of list) {
        if (!orderIds.includes(q.id)) ordered.push(q);
      }
      list = ordered;
    } else {
      list = shuffled(list, rngFrom(attempt.id));
    }
  }

  const activeQuestions = attempt.question_seconds > 0
    ? list.filter((q) => q.id === attempt.question_order?.[attempt.question_cursor])
    : list;

  return {
    status: 'running',
    ...base,
    now: Date.now(),
    endsAt: attempt.ends_at == null ? null : new Date(attempt.ends_at).getTime(),
    total: attempt.question_seconds > 0 ? (attempt.question_order?.length ?? questions.length) : questions.length,
    // Correct answers are never sent while the exam is running.
    questions: activeQuestions,
    questionCursor: attempt.question_cursor,
    questionDeadline: attempt.question_seconds > 0 && attempt.question_deadline
      ? new Date(attempt.question_deadline).getTime()
      : null,
    answered,
    proctor: {
      detect: exam.detect_cheating,
      max: exam.max_violations,
      fullscreen: exam.require_fullscreen,
      watermark: exam.watermark !== false,
      violations: attempt.violations,
    },
  };
}

/* ---------- full answer sheet (admin view and PDFs) ---------- */

export async function getAttemptDetail(sql, attemptId) {
  const found = await sql`SELECT * FROM attempts WHERE id = ${attemptId}`;
  let attempt = found[0];
  if (!attempt) return null;
  if (!attempt.finished_at && isExpired(attempt)) {
    attempt = await finalizeAttempt(sql, attempt, 'time');
  }
  const exam = await getExam(sql, attempt.exam_id);
  const questions = await getQuestions(sql, attempt.exam_id);
  const g = gradeAnswers(questions, attempt.answers, attempt.mark_correct, attempt.mark_negative);
  const percent = percentOf(g.score, g.totalMarks);
  const passPercent = exam?.pass_percent ?? 0;
  return {
    id: attempt.id,
    examId: attempt.exam_id,
    examTitle: exam?.title ?? '',
    name: attempt.student_name,
    ref: attempt.student_ref,
    registration: attempt.registration_data || {},
    startedAt: attempt.started_at,
    finishedAt: attempt.finished_at,
    status: attempt.finished_at ? 'submitted' : 'in_progress',
    endReason: attempt.end_reason,
    markCorrect: attempt.mark_correct,
    markNegative: attempt.mark_negative,
    passPercent,
    score: g.score,
    totalMarks: g.totalMarks,
    percent,
    passed: attempt.finished_at ? passFlag(percent, passPercent) : null,
    correct: g.correct,
    wrong: g.wrong,
    unanswered: g.unanswered,
    total: g.total,
    violations: attempt.violations,
    flags: attempt.flags || {},
    showAnswers: exam?.show_answers ?? true,
    review: g.review,
  };
}

/* ---------- validation (admin input) ---------- */

export function cleanQuestion(input) {
  const text = typeof input?.text === 'string' ? input.text.trim() : '';
  if (!text) return { error: 'Write the question text.' };
  if (text.length > 1500) return { error: 'The question text is too long.' };
  if (!Array.isArray(input?.options)) return { error: 'Add at least 2 options.' };
  const options = input.options.map((o) => String(o ?? '').trim());
  if (options.length < 2 || options.length > 6) return { error: 'A question needs 2 to 6 options.' };
  if (options.some((o) => !o)) return { error: 'Fill in every option or remove the empty ones.' };
  if (options.some((o) => o.length > 400)) return { error: 'An option is too long.' };
  const answer = Number(input?.answer);
  if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) {
    return { error: 'Choose which option is correct.' };
  }
  return { value: { text, options, answer } };
}

export const STATUSES = ['draft', 'published', 'closed'];

function dateOrNull(v) {
  if (v === null || v === '') return { value: null };
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return { error: 'That date is not valid.' };
  return { value: d.toISOString() };
}

// Returns { error } or { value } with only the fields that were sent.
export function cleanExamPatch(input, existing = null) {
  const v = {};
  if (input.title !== undefined) {
    if (typeof input.title !== 'string') return { error: 'The title must be text.' };
    const t = input.title.trim();
    if (!t) return { error: 'The exam needs a title.' };
    if (t.length > 200) return { error: 'The title is too long.' };
    v.title = t;
  }
  if (input.description !== undefined) {
    const d = String(input.description).trim();
    if (d.length > 2000) return { error: 'The description is too long.' };
    v.description = d;
  }
  if (input.exam_code !== undefined) {
    const code = String(input.exam_code).trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(code) || /^EX-[0-9]+$/.test(code)) return { error: 'Use 3–40 letters, numbers or hyphens. EX-number codes are reserved.' };
    v.exam_code = code;
  }
  if (input.listed !== undefined) {
    if (typeof input.listed !== 'boolean') return { error: 'Invalid home-page setting.' };
    v.listed = input.listed;
  }
  if (input.ref_mode !== undefined) {
    if (!['required','optional','hidden'].includes(input.ref_mode)) return {error:'Invalid roll/ID setting.'};
    v.ref_mode = input.ref_mode;
  }
  if (input.registration_fields !== undefined) {
    const fields = input.registration_fields;
    if (!Array.isArray(fields) || fields.length > 20) return { error: 'Use at most 20 registration fields.' };
    const ids = new Set();
    for (const f of fields) {
      if (!f || typeof f.id !== 'string' || !/^[a-z][a-z0-9_]{0,39}$/.test(f.id) || ids.has(f.id) || typeof f.label !== 'string' || !f.label.trim() || f.label.length > 80 || !['text','email','tel','number','date','textarea','select'].includes(f.type) || typeof f.required !== 'boolean') return { error: 'Invalid registration field.' };
      if (f.type === 'select' && (!Array.isArray(f.options) || f.options.length < 2 || f.options.length > 30 || f.options.some(o => typeof o !== 'string' || !o.trim() || o.length > 100))) return { error: 'Dropdown fields require 2–30 options.' };
      ids.add(f.id);
    }
    v.registration_fields = fields.map(f => ({id:f.id,label:f.label.trim(),type:f.type,required:f.required,options:f.type === 'select' ? f.options.map(o => o.trim()) : []}));
  }
  if (input.question_seconds !== undefined) {
    const n = Number(input.question_seconds);
    if (!Number.isInteger(n) || n < 0 || n > 3600) return { error: 'Question time must be 0–3600 seconds.' };
    v.question_seconds = n;
  }
  if (input.duration_min !== undefined) {
    const n = Number(input.duration_min);
    if (!Number.isInteger(n) || n < 1 || n > 600) return { error: 'Duration must be 1 to 600 minutes.' };
    v.duration_min = n;
  }
  if (input.marks_correct !== undefined) {
    const n = Number(input.marks_correct);
    if (!Number.isFinite(n) || n <= 0 || n > 100) return { error: 'Marks per correct answer must be more than 0.' };
    v.marks_correct = n;
  }
  if (input.marks_negative !== undefined) {
    const n = Number(input.marks_negative);
    if (!Number.isFinite(n) || n < 0 || n > 100) return { error: 'Negative marks must be 0 or more.' };
    v.marks_negative = n;
  }
  if (input.pass_percent !== undefined) {
    const n = Number(input.pass_percent);
    if (!Number.isFinite(n) || n < 0 || n > 100) return { error: 'Passing percentage must be between 0 and 100.' };
    v.pass_percent = n;
  }
  if (input.status !== undefined) {
    if (!STATUSES.includes(input.status)) return { error: 'Unknown status.' };
    v.status = input.status;
  }
  for (const key of [
    'total_timer', 'show_answers', 'allow_retake', 'shuffle_questions', 'shuffle_options',
    'detect_cheating', 'require_fullscreen', 'watermark',
  ]) {
    if (input[key] !== undefined) {
      if (typeof input[key] !== 'boolean') return { error: `${key} must be true or false.` };
      v[key] = input[key];
    }
  }
  if (input.hidden_rules !== undefined) {
    if (!Array.isArray(input.hidden_rules) || input.hidden_rules.some((k) => !RULE_KEYS.includes(k))) {
      return { error: 'Unknown instruction option.' };
    }
    v.hidden_rules = [...new Set(input.hidden_rules)];
  }
  if (input.custom_instructions !== undefined) {
    const t = String(input.custom_instructions).trim();
    if (t.length > 1500) return { error: 'Extra instructions can be at most 1500 characters.' };
    v.custom_instructions = t;
  }
  if (input.max_violations !== undefined) {
    const n = Number(input.max_violations);
    if (!Number.isInteger(n) || n < 0 || n > 20) return { error: 'Allowed warnings must be 0 to 20.' };
    v.max_violations = n;
  }
  if (input.access_code !== undefined) {
    const c = String(input.access_code).trim();
    if (c.length > 40) return { error: 'The access code is too long.' };
    v.access_code = c;
  }
  for (const key of ['opens_at', 'closes_at']) {
    if (input[key] !== undefined) {
      const r = dateOrNull(input[key]);
      if (r.error) return { error: r.error };
      v[key] = r.value;
    }
  }
  const has = (k) => Object.prototype.hasOwnProperty.call(v, k);
  const effOpen = has('opens_at') ? v.opens_at : existing?.opens_at ?? null;
  const effClose = has('closes_at') ? v.closes_at : existing?.closes_at ?? null;
  if (effOpen && effClose && new Date(effClose) <= new Date(effOpen)) {
    return { error: 'The closing time must be after the opening time.' };
  }
  return { value: v };
}
