import { db } from '@/lib/db';
import { fail, json, readJson, route, toId } from '@/lib/http';
import { buildState, isExpired } from '@/lib/portal';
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
  const skip = body.choice === null;
  if (!qid) return fail('Bad request.', 400);

  let choice = 0;
  if (!skip) {
    choice = Number(body.choice);
    if (!Number.isInteger(choice) || choice < 0) return fail('Bad request.', 400);
  }

  const q = await sql`SELECT options FROM questions WHERE id = ${qid} AND exam_id = ${attempt.exam_id}`;
  if (!q[0] || (!skip && choice >= q[0].options.length)) return fail('Bad request.', 400);

  if (attempt.question_seconds > 0) {
    await sql`UPDATE attempts SET answers = CASE WHEN ${skip} THEN answers ELSE answers || jsonb_build_object(${String(qid)}::text, ${choice}::int) END, question_cursor = question_cursor + 1, question_deadline = clock_timestamp() + question_seconds * interval '1 second' WHERE id = ${attemptId} AND finished_at IS NULL AND (ends_at IS NULL OR ends_at > clock_timestamp()) AND question_deadline > clock_timestamp() AND (question_order ->> question_cursor)::int = ${qid}`;
    return json(await buildState(sql, attemptId));
  }
  if (skip) return fail('Bad request.');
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
