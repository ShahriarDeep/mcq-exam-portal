import { db } from '@/lib/db';
import { fail, json, route } from '@/lib/http';
import { buildState, finalizeAttempt } from '@/lib/portal';
import { getAttemptId } from '@/lib/student';

export const dynamic = 'force-dynamic';

export const POST = route(async () => {
  const sql = await db();
  const attemptId = await getAttemptId();
  if (!attemptId) return fail('No exam in progress.', 400);
  const found = await sql`SELECT * FROM attempts WHERE id = ${attemptId}`;
  if (!found[0]) return fail('No exam in progress.', 400);
  await finalizeAttempt(sql, found[0]);
  return json(await buildState(sql, attemptId));
});
