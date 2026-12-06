import { checkCredentials, setAdminCookie } from '@/lib/auth';
import { fail, json, readJson, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(async (request) => {
  const { username, password } = await readJson(request);
  if (!checkCredentials(username, password)) {
    await new Promise((resolve) => setTimeout(resolve, 700)); // slows down password guessing
    return fail('Wrong username or password.', 401);
  }
  await setAdminCookie();
  return json({ ok: true });
});
