import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, json, readJson, route, toId } from '@/lib/http';
import { detectKind, parseQuestions } from '@/lib/parse-questions';
import { cleanQuestion, getExam, hasAttempts } from '@/lib/portal';

export const dynamic = 'force-dynamic';

// Import questions from the text of a .csv or .txt file.
export const POST = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const id = toId((await params).id);
  if (!id) return fail('Exam not found.', 404);

  const { text, filename, replace } = await readJson(request);
  if (typeof text !== 'string' || !text.trim()) return fail('There is no text to import.');
  if (text.length > 2_000_000) return fail('The import is too large (2 MB maximum).', 413);

  const { questions, errors } = parseQuestions(text, detectKind(filename, text));
  if (errors.length) {
    return fail(`Found ${errors.length} problem${errors.length === 1 ? '' : 's'}. Nothing was imported.`, 400, {
      errors: errors.slice(0, 50),
    });
  }
  if (!questions.length) return fail('No questions were found in that text.');
  const invalid = questions.map((q, i) => ({ row: i + 1, ...cleanQuestion(q) })).filter((q) => q.error);
  if (invalid.length) return fail('Some imported questions exceed supported limits. Nothing was imported.', 400, {
    errors: invalid.slice(0, 50).map((q) => `Question ${q.row}: ${q.error}`),
  });
  if (questions.length > 1000) return fail('Please import at most 1000 questions at a time.');

  const sql = await db();
  if (!(await getExam(sql, id))) return fail('Exam not found.', 404);
  if (await hasAttempts(sql, id)) {
    return fail('Students have already started this exam. Duplicate the exam to import questions safely.', 409);
  }

  let base = 0;
  if (!replace) {
    const [{ m }] = await sql`SELECT COALESCE(MAX(position), 0)::int AS m FROM questions WHERE exam_id = ${id}`;
    base = m;
  }

  // One request, all or nothing.
  const statements = [];
  if (replace) statements.push(sql`DELETE FROM questions WHERE exam_id = ${id}`);
  questions.forEach((q, i) => {
    statements.push(sql`
      INSERT INTO questions (exam_id, position, text, options, answer)
      VALUES (${id}, ${base + i + 1}::int, ${q.text}, ${JSON.stringify(q.options)}::jsonb, ${q.answer}::int)`);
  });
  await sql.transaction(statements);

  return json({ imported: questions.length });
});
