import { db } from '@/lib/db';
import { fail, json, route } from '@/lib/http';
import { buildState } from '@/lib/portal';
import { clearAttemptId, getAttemptId } from '@/lib/student';

export const dynamic = 'force-dynamic';

// Leaves the results screen and goes back to the exam list.
export const POST = route(async () => {
  const sql = await db();
  const state = await buildState(sql, await getAttemptId());
  if (state.status === 'running') return fail('Your exam is still running.', 409);
  await clearAttemptId();
  return json({ ok: true });
});
