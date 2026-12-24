import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, route, toId } from '@/lib/http';
import { newExamCode } from '@/lib/code';

export const dynamic = 'force-dynamic';

// Copies an exam and all its questions into a new draft (no results, new code).
export const POST = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);
  const sql = await db();
  let code = '';
  for (let i = 0; i < 10 && !code; i += 1) {
    const c = newExamCode();
    if (!(await sql`SELECT id FROM exams WHERE upper(exam_code) = ${c}`).length) code = c;
  }
  if (!code) return fail('Could not generate a unique exam code. Please try again.', 409);
  const rows = await sql`
    WITH new_exam AS (
      INSERT INTO exams (
        title, description, duration_min, marks_correct, marks_negative, status, show_answers,
        allow_retake, pass_percent, shuffle_questions, shuffle_options, detect_cheating,
        max_violations, require_fullscreen, access_code, total_timer, question_seconds,
        registration_fields, ref_mode, hidden_rules, custom_instructions, exam_code, listed, watermark
      )
      SELECT left(title, 190) || ' (copy)', description, duration_min, marks_correct, marks_negative,
        'draft', show_answers, allow_retake, pass_percent, shuffle_questions, shuffle_options,
        detect_cheating, max_violations, require_fullscreen, access_code, total_timer,
        question_seconds, registration_fields, ref_mode, hidden_rules, custom_instructions, ${code}::text, FALSE, watermark
      FROM exams WHERE id = ${id}
      RETURNING id
    ), copied AS (
      INSERT INTO questions (exam_id, position, text, options, answer)
      SELECT n.id, q.position, q.text, q.options, q.answer
      FROM new_exam n, questions q WHERE q.exam_id = ${id}
      RETURNING 1
    )
    SELECT id FROM new_exam`;
  if (!rows[0]) return fail('Exam not found.', 404);
  return json({ id: rows[0].id }, 201);
});
