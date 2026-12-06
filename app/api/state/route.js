import { db } from '@/lib/db';
import { json, route } from '@/lib/http';
import { buildState } from '@/lib/portal';
import { clearAttemptId, getAttemptId } from '@/lib/student';

export const dynamic = 'force-dynamic';

export const GET = route(async (request) => {
  const sql = await db();
  const state = await buildState(sql, await getAttemptId());
  // A fresh document must never reopen an old result screen.
  if (state.status === 'finished' && request.headers.get('x-exam-active') !== '1') {
    await clearAttemptId();
    return json({ status: 'none' });
  }
  return json(state);
});
