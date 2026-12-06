import { neon } from '@neondatabase/serverless';
import { ConfigError } from './http';

let client = null;
let ready = null;

async function init(sql) {
  await sql`CREATE TABLE IF NOT EXISTS exams (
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
  )`;
  await sql`CREATE TABLE IF NOT EXISTS questions (
    id SERIAL PRIMARY KEY,
    exam_id INT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    position INT NOT NULL DEFAULT 0,
    text TEXT NOT NULL,
    options JSONB NOT NULL,
    answer INT NOT NULL
  )`;
  await sql`CREATE TABLE IF NOT EXISTS attempts (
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
  )`;
  // Columns added in later versions (safe to run every time).
  await sql`ALTER TABLE exams
    ADD COLUMN IF NOT EXISTS pass_percent DOUBLE PRECISION NOT NULL DEFAULT 40,
    ADD COLUMN IF NOT EXISTS shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS shuffle_options BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS detect_cheating BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS max_violations INT NOT NULL DEFAULT 3,
    ADD COLUMN IF NOT EXISTS require_fullscreen BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS access_code TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS opens_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS closes_at TIMESTAMPTZ`;
  await sql`ALTER TABLE attempts
    ADD COLUMN IF NOT EXISTS violations INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS flags JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS end_reason TEXT`;
  await sql`CREATE INDEX IF NOT EXISTS questions_exam_idx ON questions(exam_id)`;
  await sql`CREATE INDEX IF NOT EXISTS attempts_exam_idx ON attempts(exam_id)`;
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
