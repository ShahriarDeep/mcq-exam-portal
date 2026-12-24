import { neon } from '@neondatabase/serverless';
import { ConfigError } from './http';
import { newExamCode } from './code';

let client = null;
let ready = null;

async function init(sql) {
  // Serialize schema initialization across independent serverless instances.
  // The transaction-scoped lock is released automatically on commit or rollback.
  await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(746281, 1)`,
    sql`CREATE TABLE IF NOT EXISTS exams (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    duration_min INT NOT NULL DEFAULT 60,
    marks_correct DOUBLE PRECISION NOT NULL DEFAULT 1,
    marks_negative DOUBLE PRECISION NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft',
    show_answers BOOLEAN NOT NULL DEFAULT TRUE,
    allow_retake BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
    sql`CREATE TABLE IF NOT EXISTS questions (
    id SERIAL PRIMARY KEY,
    exam_id INT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    position INT NOT NULL DEFAULT 0,
    text TEXT NOT NULL,
    options JSONB NOT NULL,
    answer INT NOT NULL
  )`,
    sql`CREATE TABLE IF NOT EXISTS attempts (
    id TEXT PRIMARY KEY,
    exam_id INT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    student_ref TEXT NOT NULL DEFAULT '',
    started_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    finished_at TIMESTAMPTZ,
    answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    mark_correct DOUBLE PRECISION NOT NULL,
    mark_negative DOUBLE PRECISION NOT NULL,
    score DOUBLE PRECISION,
    correct INT,
    wrong INT,
    unanswered INT,
    total INT
  )`,
    // Columns added in later versions (safe to run every time).
    sql`ALTER TABLE exams
    ADD COLUMN IF NOT EXISTS pass_percent DOUBLE PRECISION NOT NULL DEFAULT 40,
    ADD COLUMN IF NOT EXISTS shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS shuffle_options BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS detect_cheating BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS max_violations INT NOT NULL DEFAULT 3,
    ADD COLUMN IF NOT EXISTS require_fullscreen BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS watermark BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS listed BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS hidden_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS custom_instructions TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS access_code TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS opens_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS closes_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS exam_code TEXT,
    ADD COLUMN IF NOT EXISTS total_timer BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS question_seconds INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS registration_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS ref_mode TEXT NOT NULL DEFAULT 'optional'`,
    sql`CREATE UNIQUE INDEX IF NOT EXISTS exams_custom_code_idx ON exams(exam_code) WHERE exam_code IS NOT NULL`,
    sql`CREATE INDEX IF NOT EXISTS exams_upper_code_idx ON exams(upper(exam_code)) WHERE exam_code IS NOT NULL`,
    sql`ALTER TABLE attempts
    ADD COLUMN IF NOT EXISTS violations INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS flags JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS end_reason TEXT,
    ADD COLUMN IF NOT EXISTS question_seconds INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS question_order JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS question_cursor INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS question_deadline TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS registration_data JSONB NOT NULL DEFAULT '{}'::jsonb`,
    sql`ALTER TABLE attempts ALTER COLUMN ends_at DROP NOT NULL`,
    sql`CREATE INDEX IF NOT EXISTS questions_exam_idx ON questions(exam_id)`,
    sql`CREATE INDEX IF NOT EXISTS attempts_exam_idx ON attempts(exam_id)`
  ]);

  // Every exam needs its own private code. Older exams that only had a number get a random one.
  const missing = await sql`SELECT id FROM exams WHERE exam_code IS NULL`;
  for (const row of missing) {
    for (let tries = 0; tries < 5; tries += 1) {
      const code = newExamCode();
      const done = await sql`
        UPDATE exams SET exam_code = ${code}
        WHERE id = ${row.id} AND exam_code IS NULL
          AND NOT EXISTS (SELECT 1 FROM exams WHERE exam_code = ${code})
        RETURNING id`;
      if (done.length) break;
    }
  }
}

// Returns the SQL client. Creates the tables the first time it is called.
export async function db() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    throw new ConfigError(
      'The database is not connected. Add a Neon Postgres database in Vercel (DATABASE_URL is missing).'
    );
  }
  if (!client) client = neon(url);
  if (!ready) {
    ready = init(client).catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  return client;
}
