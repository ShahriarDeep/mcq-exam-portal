import { db } from '@/lib/db';
import { json, route } from '@/lib/http';
import { buildState } from '@/lib/portal';
import { getAttemptId } from '@/lib/student';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const sql = await db();
  return json(await buildState(sql, await getAttemptId()));
});
