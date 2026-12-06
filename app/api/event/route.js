import { db } from '@/lib/db';
import { fail, json, readJson, route } from '@/lib/http';
import { buildState, finalizeAttempt, isExpired } from '@/lib/portal';
import { getAttemptId } from '@/lib/student';

export const dynamic = 'force-dynamic';

// These count as warnings. The others are only recorded for the examiner.
const COUNTED = ['tab_switch', 'fullscreen_exit'];
const LOGGED = [...COUNTED, 'copy', 'paste', 'context_menu', 'blocked_key'];

export const POST = route(async (request) => {
  const sql = await db();
  const attemptId = await getAttemptId();
  if (!attemptId) return fail('No exam in progress.', 400);

  const { type } = await readJson(request);
  if (!LOGGED.includes(type)) return fail('Bad request.', 400);

  const found = await sql`
    SELECT a.*, e.detect_cheating, e.max_violations
    FROM attempts a JOIN exams e ON e.id = a.exam_id
    WHERE a.id = ${attemptId}`;
  const attempt = found[0];
  if (!attempt) return fail('No exam in progress.', 400);
  if (attempt.finished_at || isExpired(attempt)) return json({ over: true });
  if (!attempt.detect_cheating) return json({ ok: true, violations: attempt.violations, max: 0 });

  const counted = COUNTED.includes(type);
  const rows = await sql`
    UPDATE attempts
    SET flags = flags || jsonb_build_object(${type}::text, COALESCE((flags ->> ${type}::text)::int, 0) + 1),
        violations = violations + ${counted ? 1 : 0}::int
    WHERE id = ${attemptId} AND finished_at IS NULL
    RETURNING violations`;
  const violations = rows[0]?.violations ?? attempt.violations;
  const max = attempt.max_violations;

  // Too many warnings: submit the exam automatically.
  if (counted && max > 0 && violations >= max) {
    const latest = await sql`SELECT * FROM attempts WHERE id = ${attemptId}`;
    await finalizeAttempt(sql, latest[0], 'violations');
    return json({ violations, max, finished: true, state: await buildState(sql, attemptId) });
  }

  return json({ ok: true, violations, max });
});
