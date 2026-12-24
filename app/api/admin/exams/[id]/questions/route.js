import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, readJson, route, toId } from '@/lib/http';
import { cleanQuestion, getExam, hasAttempts } from '@/lib/portal';

export const dynamic = 'force-dynamic';

export const POST = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);

  const { error, value } = cleanQuestion(await readJson(request));
  if (error) return fail(error);

  const sql = await db();
  if (!(await getExam(sql, id))) return fail('Exam not found.', 404);
  if (await hasAttempts(sql, id)) {
    return fail('Students have already started this exam. Duplicate the exam to add questions safely.', 409);
  }

  const rows = await sql`
    INSERT INTO questions (exam_id, position, text, options, answer)
    VALUES (
      ${id},
      (SELECT COALESCE(MAX(position), 0) + 1 FROM questions WHERE exam_id = ${id}),
      ${value.text},
      ${JSON.stringify(value.options)}::jsonb,
      ${value.answer}::int
    )
    RETURNING *`;
  return json({ question: rows[0] }, 201);
});

export const DELETE = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);
  const sql = await db();
  if (!(await getExam(sql, id))) return fail('Exam not found.', 404);
  if (await hasAttempts(sql, id)) {
    return fail('Students have already started this exam. Questions cannot be deleted without corrupting past results.', 409);
  }
  await sql`DELETE FROM questions WHERE exam_id = ${id}`;
  return json({ ok: true });
});
