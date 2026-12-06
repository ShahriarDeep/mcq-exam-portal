import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, route } from '@/lib/http';
import { getAttemptDetail } from '@/lib/portal';

export const dynamic = 'force-dynamic';

// One student's full answer sheet.
export const GET = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const { aid } = await params;
  const sql = await db();
  const detail = await getAttemptDetail(sql, aid);
  if (!detail) return fail('Answer sheet not found.', 404);
  return json(detail);
});

export const DELETE = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const { aid } = await params;
  const sql = await db();
  await sql`DELETE FROM attempts WHERE id = ${aid}`;
  return json({ ok: true });
});
