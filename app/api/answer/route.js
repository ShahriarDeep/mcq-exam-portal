import { db } from '@/lib/db';
import { fail, json, readJson, route, toId } from '@/lib/http';
import { isExpired } from '@/lib/portal';
import { getAttemptId } from '@/lib/student';

export const dynamic = 'force-dynamic';

export const POST = route(async (request) => {
  const sql = await db();
  const attemptId = await getAttemptId();
  if (!attemptId) return fail('No exam in progress.', 400);

  const found = await sql`SELECT * FROM attempts WHERE id = ${attemptId}`;
  const attempt = found[0];
  if (!attempt) return fail('No exam in progress.', 400);
  if (attempt.finished_at || isExpired(attempt)) return fail('over', 409);

  const body = await readJson(request);
  const qid = toId(body.qid);
  const choice = Number(body.choice);
  if (!qid || !Number.isInteger(choice) || choice < 0) return fail('Bad request.', 400);

  const q = await sql`SELECT options FROM questions WHERE id = ${qid} AND exam_id = ${attempt.exam_id}`;
  if (!q[0] || choice >= q[0].options.length) return fail('Bad request.', 400);

  // Atomic: only saves if this question has no answer yet and time is not up. Answers are final.
  const key = String(qid);
  const nowIso = new Date().toISOString();
  const rows = await sql`
    UPDATE attempts
    SET answers = answers || jsonb_build_object(${key}::text, ${choice}::int)
    WHERE id = ${attemptId}
      AND finished_at IS NULL
      AND (ends_at IS NULL OR ends_at > ${nowIso}::timestamptz)
      AND (answers ->> ${key}::text) IS NULL
    RETURNING id`;

  if (!rows.length) {
    const again = await sql`SELECT * FROM attempts WHERE id = ${attemptId}`;
    const over = !again[0] || again[0].finished_at || isExpired(again[0]);
    return fail(over ? 'over' : 'locked', 409);
  }
  return json({ ok: true });
});
