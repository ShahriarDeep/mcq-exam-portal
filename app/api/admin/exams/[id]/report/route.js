import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, pdfResponse, route, toId } from '@/lib/http';
import { finalizeAttempt, getExam, passFlag, percentOf } from '@/lib/portal';
import { buildReportPdf } from '@/lib/pdf';

export const dynamic = 'force-dynamic';

// Results of everyone who submitted this exam, as one PDF.
export const GET = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);

  const sql = await db();
  const exam = await getExam(sql, id);
  if (!exam) return fail('Exam not found.', 404);

  const nowIso = new Date().toISOString();
  const expired = await sql`
    SELECT * FROM attempts
    WHERE exam_id = ${id} AND finished_at IS NULL AND ends_at <= ${nowIso}::timestamptz`;
  for (const a of expired) await finalizeAttempt(sql, a, 'time');

  const rows = await sql`
    SELECT id, registration_data, student_name, student_ref, finished_at, score, total, mark_correct, violations
    FROM attempts WHERE exam_id = ${id}`;

  const done = rows.filter((r) => r.finished_at);
  const attempts = done.map((r) => {
    const totalMarks = Math.round(r.total * r.mark_correct * 100) / 100;
    const percent = percentOf(r.score, totalMarks);
    return {
      id: r.id,
      registration: r.registration_data || {},
      name: r.student_name,
      ref: r.student_ref,
      score: r.score,
      totalMarks,
      percent,
      passed: passFlag(percent, exam.pass_percent),
      violations: r.violations,
    };
  });

  const bytes = await buildReportPdf(exam, attempts, { inProgress: rows.length - done.length });
  return pdfResponse(bytes, `${exam.title}-results-report`);
});
