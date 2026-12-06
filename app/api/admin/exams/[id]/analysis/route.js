import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, route, toId } from '@/lib/http';
import { finalizeAttempt, getExam, getQuestions } from '@/lib/portal';

export const dynamic = 'force-dynamic';

// How each question performed across all submitted attempts.
export const GET = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);

  const sql = await db();
  if (!(await getExam(sql, id))) return fail('Exam not found.', 404);

  const nowIso = new Date().toISOString();
  const expired = await sql`
    SELECT * FROM attempts
    WHERE exam_id = ${id} AND finished_at IS NULL AND ends_at <= ${nowIso}::timestamptz`;
  for (const a of expired) await finalizeAttempt(sql, a, 'time');

  const questions = await getQuestions(sql, id);
  const attempts = await sql`SELECT answers FROM attempts WHERE exam_id = ${id} AND finished_at IS NOT NULL`;
  const n = attempts.length;

  const items = questions.map((q, index) => {
    const counts = q.options.map(() => 0);
    let skipped = 0;
    for (const a of attempts) {
      const v = a.answers?.[String(q.id)];
      if (v === undefined || v === null) skipped++;
      else if (counts[Number(v)] !== undefined) counts[Number(v)]++;
    }
    const correct = counts[q.answer] || 0;
    const answeredCount = counts.reduce((s, c) => s + c, 0);
    return {
      id: q.id,
      number: index + 1,
      text: q.text,
      options: q.options,
      answer: q.answer,
      counts,
      skipped,
      correct,
      wrong: answeredCount - correct,
      correctPct: n ? Math.round((correct / n) * 1000) / 10 : null,
    };
  });

  return json({ submitted: n, items });
});
