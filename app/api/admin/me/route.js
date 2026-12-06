import { guard } from '@/lib/auth';
import { json, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const denied = await guard();
  if (denied) return denied;
  return json({ ok: true });
});
