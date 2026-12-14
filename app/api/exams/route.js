import { db } from '@/lib/db';
import { json, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

// Public exam list. Only exams the teacher chose to show on the home page are listed.
// A private exam is found only by typing its exact code: GET /api/exams?code=ABC123
export const GET = route(async (request) => {
  const code = new URL(request.url).searchParams.get('code')?.trim().toUpperCase() || '';
  const sql = await db();
  const rows = code
    ? await sql`
        SELECT e.id, e.title, e.description, e.duration_min, e.total_timer, e.question_seconds, e.registration_fields, e.ref_mode, e.marks_correct, e.marks_negative,
               e.pass_percent, e.opens_at, e.closes_at, e.detect_cheating, e.max_violations,
               e.require_fullscreen, e.hidden_rules, e.custom_instructions, (e.access_code <> '') AS needs_code,
               (SELECT count(*)::int FROM questions q WHERE q.exam_id = e.id) AS question_count
        FROM exams e
        WHERE e.status = 'published' AND upper(e.exam_code) = ${code}`
    : await sql`
        SELECT e.id, e.title, e.description, e.duration_min, e.total_timer, e.question_seconds, e.registration_fields, e.ref_mode, e.marks_correct, e.marks_negative,
               e.pass_percent, e.opens_at, e.closes_at, e.detect_cheating, e.max_violations,
               e.require_fullscreen, e.hidden_rules, e.custom_instructions, (e.access_code <> '') AS needs_code,
               (SELECT count(*)::int FROM questions q WHERE q.exam_id = e.id) AS question_count
        FROM exams e
        WHERE e.status = 'published' AND e.listed = TRUE
        ORDER BY e.created_at DESC`;
  return json({ exams: rows.filter((r) => r.question_count > 0) });
});
