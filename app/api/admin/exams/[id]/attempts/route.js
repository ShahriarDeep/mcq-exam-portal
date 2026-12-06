import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, route, toId } from '@/lib/http';
import { finalizeAttempt, getExam, passFlag, percentOf } from '@/lib/portal';

export const dynamic = 'force-dynamic';

export const GET = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);

  const sql = await db();
  const exam = await getExam(sql, id);
  if (!exam) return fail('Exam not found.', 404);

  // Students who closed the tab: lock and mark any attempt whose time is up.
  const nowIso = new Date().toISOString();
  const expired = await sql`
    SELECT * FROM attempts
    WHERE exam_id = ${id} AND finished_at IS NULL AND ends_at <= ${nowIso}::timestamptz`;
  for (const a of expired) await finalizeAttempt(sql, a, 'time');

  const rows = await sql`
    SELECT id, student_name, student_ref, registration_data, started_at, finished_at, score, correct, wrong, unanswered,
           total, mark_correct, violations, end_reason
    FROM attempts
    WHERE exam_id = ${id}
    ORDER BY started_at DESC`;

  const attempts = rows.map((r) => {
    const totalMarks = r.total === null ? null : Math.round(r.total * r.mark_correct * 100) / 100;
    const done = Boolean(r.finished_at);
    const percent = done ? percentOf(r.score, totalMarks) : null;
    return {
      id: r.id,
      name: r.student_name,
      ref: r.student_ref,
      registration: r.registration_data || {},
      startedAt: r.started_at,
      finishedAt: r.finished_at,
      status: done ? 'submitted' : 'in_progress',
      endReason: r.end_reason,
      score: r.score,
      correct: r.correct,
      wrong: r.wrong,
      unanswered: r.unanswered,
      total: r.total,
      totalMarks,
      percent,
      passed: done ? passFlag(percent, exam.pass_percent) : null,
      violations: r.violations,
    };
  });
  return json({ exam, attempts });
});
