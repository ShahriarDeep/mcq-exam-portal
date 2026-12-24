import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, readJson, route } from '@/lib/http';
import { newExamCode } from '@/lib/code';
import { cleanExamPatch } from '@/lib/portal';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const denied = await guard();
  if (denied) return denied;
  const sql = await db();
  const exams = await sql`
    SELECT e.*,
           (SELECT count(*)::int FROM questions q WHERE q.exam_id = e.id) AS question_count,
           (SELECT count(*)::int FROM attempts a WHERE a.exam_id = e.id) AS attempt_count
    FROM exams e
    ORDER BY e.created_at DESC`;
  return json({ exams });
});

export const POST = route(async (request) => {
  const denied = await guard();
  if (denied) return denied;
  const { title, code: wanted } = await readJson(request);
  const t = String(title ?? '').trim();
  if (!t) return fail('Give the exam a title.');
  if (t.length > 200) return fail('The title is too long.');
  const sql = await db();
  let code = '';
  if (String(wanted ?? '').trim()) {
    const checked = cleanExamPatch({ exam_code: wanted });
    if (checked.error) return fail(checked.error);
    code = checked.value.exam_code;
    const taken = await sql`SELECT id FROM exams WHERE upper(exam_code) = ${code}`;
    if (taken.length) return fail('That exam code is already used by another exam.');
  } else {
    for (let i = 0; i < 10 && !code; i += 1) {
      const c = newExamCode();
      if (!(await sql`SELECT id FROM exams WHERE upper(exam_code) = ${c}`).length) code = c;
    }
    if (!code) return fail('Could not generate a unique exam code. Please enter one manually.', 409);
  }
  const rows = await sql`INSERT INTO exams (title, exam_code) VALUES (${t}, ${code}) RETURNING *`;
  return json({ exam: rows[0] }, 201);
});
