// Small fetch helper for the browser. Throws an Error with a readable message on failure.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Small fetch helper for the browser. Throws an Error with a readable message on failure.
// `retries` re-sends the request after a network failure (only use it for safe, repeatable calls).
// A dropped connection throws an error with `offline: true` so the screen can wait and retry.
export async function api(url, { method = 'GET', body, headers = {}, retries = 0, timeout = 15000 } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        signal: ctrl.signal,
      });
    } catch {
      clearTimeout(timer);
      if (attempt < retries) { await sleep(600 * (attempt + 1)); continue; }
      const err = new Error('Connection problem. Please check your internet.');
      err.offline = true;
      throw err;
    }
    clearTimeout(timer);
    if ([502, 503, 504].includes(res.status) && attempt < retries) { await sleep(600 * (attempt + 1)); continue; }
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* no body */
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || 'Something went wrong. Please try again.');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }
}

export function fmtNum(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '';
  return String(Math.round(Number(n) * 100) / 100);
}

// Admin calls: if the login has expired (401), tell the page so it can show the login form.
export function adminApi(onAuthLost) {
  return async (url, options) => {
    try {
      return await api(url, options);
    } catch (e) {
      if (e.status === 401 && onAuthLost) onAuthLost();
      throw e;
    }
  };
}
