import { checkCredentials, setAdminCookie } from '@/lib/auth';
import { clientIp, fail, json, readJson, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

// Best-effort per-instance sliding window limiter (stops bursts without blocking billed sleep).
// For multi-region distributed rate limiting, pair with Vercel Firewall / Redis.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const attemptsByIp = new Map();

function isLimited(ip) {
  const now = Date.now();
  const list = (attemptsByIp.get(ip) || []).filter((ts) => now - ts < WINDOW_MS);
  if (list.length === 0) attemptsByIp.delete(ip);
  else attemptsByIp.set(ip, list);
  return list.length >= MAX_ATTEMPTS;
}

function recordFailure(ip) {
  const now = Date.now();
  const list = (attemptsByIp.get(ip) || []).filter((ts) => now - ts < WINDOW_MS);
  list.push(now);
  attemptsByIp.set(ip, list);
  if (attemptsByIp.size > 5000) {
    const oldest = attemptsByIp.keys().next().value;
    if (oldest) attemptsByIp.delete(oldest);
  }
}

export const POST = route(async (request) => {
  const ip = clientIp(request);
  if (isLimited(ip)) {
    return fail('Too many login attempts. Please wait a few minutes and try again.', 429);
  }
  const { username, password } = await readJson(request);
  if (!checkCredentials(username, password)) {
    recordFailure(ip);
    return fail('Wrong username or password.', 401);
  }
  attemptsByIp.delete(ip);
  await setAdminCookie();
  return json({ ok: true });
});
