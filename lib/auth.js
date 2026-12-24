import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { ConfigError, fail } from './http';

const COOKIE = 'portal_admin';
const MAX_AGE_SECONDS = 12 * 60 * 60;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (s && (process.env.NODE_ENV !== 'production' || s.length >= 32)) return s;
  if (process.env.NODE_ENV === 'production') {
    throw new ConfigError('AUTH_SECRET must be at least 32 characters in production. Set it in Vercel.');
  }
  return 'dev-only-secret';
}

function sign(body) {
  return crypto.createHmac('sha256', secret()).update(body).digest('base64url');
}

function same(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkCredentials(username, password) {
  const expectedUser = process.env.ADMIN_USERNAME || (process.env.NODE_ENV === 'production' ? '' : 'admin');
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedPass || !expectedUser) {
    throw new ConfigError('ADMIN_USERNAME and ADMIN_PASSWORD must be set in Vercel.');
  }
  const okUser = same(username ?? '', expectedUser);
  const okPass = same(password ?? '', expectedPass);
  return okUser && okPass;
}

function credentialFingerprint() {
  const user = process.env.ADMIN_USERNAME || (process.env.NODE_ENV === 'production' ? '' : 'admin');
  const pass = process.env.ADMIN_PASSWORD || '';
  return crypto.createHash('sha256').update(`${user}\0${pass}`).digest('base64url').slice(0, 16);
}

export async function setAdminCookie() {
  const body = Buffer.from(
    JSON.stringify({ exp: Date.now() + MAX_AGE_SECONDS * 1000, fp: credentialFingerprint() })
  ).toString('base64url');
  const store = await cookies();
  store.set(COOKIE, `${body}.${sign(body)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
    priority: 'high',
  });
}

export async function clearAdminCookie() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function isAdmin() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return false;
  const [body, sig] = token.split('.');
  if (!body || !sig) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(body));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const { exp, fp } = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (typeof exp !== 'number' || exp <= Date.now()) return false;
    return typeof fp === 'string' && same(fp, credentialFingerprint());
  } catch {
    return false;
  }
}

// Use at the top of every admin route: const denied = await guard(); if (denied) return denied;
export async function guard() {
  return (await isAdmin()) ? null : fail('Please log in again.', 401);
}
