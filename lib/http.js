import { NextResponse } from 'next/server';

// Errors with messages that are safe (and useful) to show, e.g. missing settings.
export class ConfigError extends Error {}

export function json(data, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function fail(message, status = 400, extra = {}) {
  return json({ error: message, ...extra }, status);
}

export async function readJson(request) {
  try {
    return (await request.json()) || {};
  } catch {
    return {};
  }
}

export function pdfResponse(bytes, filename) {
  const safe = String(filename).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'result';
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safe}.pdf"`,
      'Cache-Control': 'no-store',
    },
  });
}

export function toId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function isUniqueViolation(err) {
  return err?.code === '23505';
}

export function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

// Wraps a route handler so unexpected errors become a clean JSON response.
export function sameOrigin(request) {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') return false;
  const origin = request.headers.get('origin');
  if (!origin) return fetchSite === 'same-origin' || fetchSite === 'none' || !fetchSite;
  try {
    const originUrl = new URL(origin);
    const reqHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (reqHost) return originUrl.host === reqHost.split(',')[0].trim();
    return originUrl.origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function route(handler) {
  return async (request, context) => {
    try {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !sameOrigin(request)) {
        return fail('Cross-site requests are not allowed.', 403);
      }
      return await handler(request, context);
    } catch (e) {
      console.error(e);
      if (e instanceof ConfigError) return fail(e.message, 500);
      if (isUniqueViolation(e)) return fail('That value is already in use.', 409);
      return fail('Something went wrong on the server. Please try again.', 500);
    }
  };
}
