import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db';
import { fail, json, readJson, route, toId } from '@/lib/http';
import { rngFrom, shuffled } from '@/lib/shuffle';
import { buildState, getExam, getQuestions } from '@/lib/portal';
import { getAttemptId, setAttemptId } from '@/lib/student';

export const dynamic = 'force-dynamic';

export const POST = route(async (request) => {
  const sql = await db();

  // Resume an exam that is still running on this device.
  const current = await getAttemptId();
  if (current) {
    const state = await buildState(sql, current);
    if (state.status === 'running') return json(state);
  }

  const body = await readJson(request);
  const examId = toId(body.examId);
  const name = String(body.name ?? '').trim().replace(/\s+/g, ' ');
  let ref = String(body.ref ?? '').trim();
  const code = String(body.code ?? '').trim().toLowerCase();

  if (!examId) return fail('Choose an exam.');
  if (!name) return fail('Please enter your name.');
  if (name.length > 80) return fail('That name is too long.');
  if (ref.length > 40) return fail('That ID is too long.');

  const exam = await getExam(sql, examId);
  if (!exam || exam.status !== 'published') return fail('This exam is not open.', 404);

  if (exam.ref_mode === 'hidden') ref = '';
  if (exam.ref_mode === 'required' && !ref) return fail('Roll number or ID is required.');
  const registration = {};
  for (const f of exam.registration_fields || []) {
    const raw = body.registration?.[f.id];
    if (raw != null && typeof raw !== 'string') return fail('Invalid registration value.');
    const value = (raw || '').trim();
    if (f.required && !value) return fail(f.label + ' is required.');
    if (value.length > 500 || (value && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) || (value && f.type === 'number' && !Number.isFinite(Number(value))) || (value && f.type === 'select' && !f.options.includes(value)) || (value && f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value))) return fail('Invalid value for ' + f.label);
    registration[f.id] = { label: f.label, value };
  }
  const now = Date.now();
  if (exam.opens_at && now < new Date(exam.opens_at).getTime()) {
    return fail('This exam has not opened yet.', 403);
  }
  if (exam.closes_at && now >= new Date(exam.closes_at).getTime()) {
    return fail('This exam has closed.', 403);
  }
  if (exam.access_code && code !== exam.access_code.toLowerCase()) {
    return fail('Wrong access code.', 403);
  }

  const [{ n }] = await sql`SELECT count(*)::int AS n FROM questions WHERE exam_id = ${examId}`;
  if (!n) return fail('This exam has no questions yet.');

  if (!exam.allow_retake) {
    const prior = await sql`
      SELECT 1 FROM attempts
      WHERE exam_id = ${examId}
        AND lower(student_name) = lower(${name})
        AND lower(student_ref) = lower(${ref})
      LIMIT 1`;
    if (prior.length) return fail('You have already taken this exam.', 409);
  }

  // Time limit, but never later than the closing time.
  let endsMs = exam.total_timer ? now + exam.duration_min * 60 * 1000 : Infinity;
  if (exam.closes_at) endsMs = Math.min(endsMs, new Date(exam.closes_at).getTime());

  const id = randomUUID();
  const startedAt = new Date(now).toISOString();
  const endsAt = Number.isFinite(endsMs) ? new Date(endsMs).toISOString() : null;

  const questions = await getQuestions(sql, examId);
  const rng = rngFrom(id);
  if (exam.shuffle_options) questions.forEach(q => shuffled(q.options, rng));
  const order = (exam.shuffle_questions ? shuffled(questions, rng) : questions).map(q => q.id);
  const seconds = exam.question_seconds || 0;
  await sql`
    INSERT INTO attempts (id, exam_id, student_name, student_ref, started_at, ends_at, mark_correct, mark_negative, question_seconds, question_order, question_deadline, registration_data)
    VALUES (${id}, ${examId}, ${name}, ${ref}, ${startedAt}::timestamptz, ${endsAt}::timestamptz,
            ${exam.marks_correct}::float8, ${exam.marks_negative}::float8, ${seconds}, ${JSON.stringify(order)}::jsonb, ${seconds ? new Date(now + seconds * 1000).toISOString() : null}::timestamptz, ${JSON.stringify(registration)}::jsonb)`;

  await setAttemptId(id);
  return json(await buildState(sql, id));
});
