// Small fetch helper for the browser. Throws an Error with a readable message on failure.
export async function api(url, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(url, {
    method,
    headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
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
