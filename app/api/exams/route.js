import { db } from '@/lib/db';
import { json, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

// Public list of exams the admin has published. The access code itself is never sent.
export const GET = route(async () => {
  const sql = await db();
  const rows = await sql`
    SELECT e.id, COALESCE(e.exam_code, 'EX-' || e.id::text) AS exam_code, e.title, e.description, e.duration_min, e.total_timer, e.question_seconds, e.registration_fields, e.ref_mode, e.marks_correct, e.marks_negative,
           e.pass_percent, e.opens_at, e.closes_at, e.detect_cheating, e.max_violations,
           e.require_fullscreen, e.hidden_rules, e.custom_instructions, (e.access_code <> '') AS needs_code,
           (SELECT count(*)::int FROM questions q WHERE q.exam_id = e.id) AS question_count
    FROM exams e
    WHERE e.status = 'published'
    ORDER BY e.created_at DESC`;
  return json({ exams: rows.filter((r) => r.question_count > 0) });
});
