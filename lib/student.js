import { cookies } from 'next/headers';

const COOKIE = 'portal_attempt';

export async function getAttemptId() {
  const store = await cookies();
  return store.get(COOKIE)?.value || null;
}

export async function setAttemptId(id) {
  const store = await cookies();
  store.set(COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
    priority: 'medium',
  });
}

export async function clearAttemptId() {
  const store = await cookies();
  store.set(COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });
}
