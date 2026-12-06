import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, readJson, route, toId } from '@/lib/http';
import { cleanQuestion } from '@/lib/portal';

export const dynamic = 'force-dynamic';

export const PATCH = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const qid = toId((await params).qid);
  if (!qid) return fail('Question not found.', 404);

  const { error, value } = cleanQuestion(await readJson(request));
  if (error) return fail(error);

  const sql = await db();
  const rows = await sql`
    UPDATE questions
    SET text = ${value.text}, options = ${JSON.stringify(value.options)}::jsonb, answer = ${value.answer}::int
    WHERE id = ${qid}
    RETURNING *`;
  if (!rows[0]) return fail('Question not found.', 404);
  return json({ question: rows[0] });
});

export const DELETE = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const qid = toId((await params).qid);
  if (!qid) return fail('Question not found.', 404);
  const sql = await db();
  await sql`DELETE FROM questions WHERE id = ${qid}`;
  return json({ ok: true });
});
