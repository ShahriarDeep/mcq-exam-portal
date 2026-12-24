import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, readJson, route, toId } from '@/lib/http';
import { cleanExamPatch, getExam, getQuestions } from '@/lib/portal';

export const dynamic = 'force-dynamic';

export const GET = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);
  const sql = await db();
  const exam = await getExam(sql, id);
  if (!exam) return fail('Exam not found.', 404);
  const questions = await getQuestions(sql, id);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM attempts WHERE exam_id = ${id}`;
  return json({ exam, questions, attemptCount: n });
});

export const PATCH = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);

  const sql = await db();
  const exam = await getExam(sql, id);
  if (!exam) return fail('Exam not found.', 404);

  const { error, value: v } = cleanExamPatch(await readJson(request), exam);
  if (error) return fail(error);
  const has = (key) => Object.prototype.hasOwnProperty.call(v, key);

  if (v.status === 'published') {
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM questions WHERE exam_id = ${id}`;
    if (!n) return fail('Add at least one question before publishing.');
  }

  if (v.exam_code) {
    const duplicate = await sql`SELECT id FROM exams WHERE upper(exam_code) = ${v.exam_code} AND id <> ${id}`;
    if (duplicate.length) return fail('Exam code is already in use.', 409);
  }
  const rows = await sql`
    UPDATE exams SET
      exam_code = COALESCE(${v.exam_code ?? null}::text, exam_code),
      title = COALESCE(${v.title ?? null}::text, title),
      description = COALESCE(${v.description ?? null}::text, description),
      ref_mode = COALESCE(${v.ref_mode ?? null}::text, ref_mode),
      registration_fields = COALESCE(${v.registration_fields === undefined ? null : JSON.stringify(v.registration_fields)}::jsonb, registration_fields),
      question_seconds = COALESCE(${v.question_seconds ?? null}::int, question_seconds),
      total_timer = COALESCE(${v.total_timer ?? null}::boolean, total_timer),
      duration_min = COALESCE(${v.duration_min ?? null}::int, duration_min),
      marks_correct = COALESCE(${v.marks_correct ?? null}::float8, marks_correct),
      marks_negative = COALESCE(${v.marks_negative ?? null}::float8, marks_negative),
      pass_percent = COALESCE(${v.pass_percent ?? null}::float8, pass_percent),
      status = COALESCE(${v.status ?? null}::text, status),
      show_answers = COALESCE(${v.show_answers ?? null}::boolean, show_answers),
      allow_retake = COALESCE(${v.allow_retake ?? null}::boolean, allow_retake),
      shuffle_questions = COALESCE(${v.shuffle_questions ?? null}::boolean, shuffle_questions),
      shuffle_options = COALESCE(${v.shuffle_options ?? null}::boolean, shuffle_options),
      detect_cheating = COALESCE(${v.detect_cheating ?? null}::boolean, detect_cheating),
      watermark = COALESCE(${v.watermark ?? null}::boolean, watermark),
      max_violations = COALESCE(${v.max_violations ?? null}::int, max_violations),
      require_fullscreen = COALESCE(${v.require_fullscreen ?? null}::boolean, require_fullscreen),
      access_code = COALESCE(${v.access_code ?? null}::text, access_code),
      listed = COALESCE(${v.listed ?? null}::boolean, listed),
      hidden_rules = COALESCE(${v.hidden_rules === undefined ? null : JSON.stringify(v.hidden_rules)}::jsonb, hidden_rules),
      custom_instructions = COALESCE(${v.custom_instructions ?? null}::text, custom_instructions),
      opens_at = CASE WHEN ${has('opens_at')}::boolean THEN ${v.opens_at ?? null}::timestamptz ELSE opens_at END,
      closes_at = CASE WHEN ${has('closes_at')}::boolean THEN ${v.closes_at ?? null}::timestamptz ELSE closes_at END
    WHERE id = ${id}
    RETURNING *`;
  return json({ exam: rows[0] });
});

export const DELETE = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);
  const sql = await db();
  await sql`DELETE FROM exams WHERE id = ${id}`;
  return json({ ok: true });
});
