import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, readJson, route } from '@/lib/http';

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
  const { title } = await readJson(request);
  const t = String(title ?? '').trim();
  if (!t) return fail('Give the exam a title.');
  if (t.length > 200) return fail('The title is too long.');
  const sql = await db();
  const rows = await sql`INSERT INTO exams (title) VALUES (${t}) RETURNING *`;
  return json({ exam: rows[0] }, 201);
});
