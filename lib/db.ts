import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

type SqlClient = NeonQueryFunction<false, false>;

let sqlClient: SqlClient | null = null;
let schemaReady: Promise<void> | null = null;

async function initializeSchema(sql: SqlClient) {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      selected_company TEXT NOT NULL,
      selected_role TEXT NOT NULL,
      roadmap_week INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS progress (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      topic TEXT NOT NULL,
      completed BOOLEAN NOT NULL DEFAULT FALSE,
      progress_type TEXT NOT NULL DEFAULT 'topic',
      roadmap_week INTEGER,
      problem_id TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, company, role, topic)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      session_type TEXT NOT NULL,
      prompt TEXT NOT NULL,
      response TEXT NOT NULL,
      topic TEXT,
      score DOUBLE PRECISION,
      legacy_id INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE sessions
    ADD COLUMN IF NOT EXISTS legacy_id INTEGER
  `;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS sessions_legacy_unique
    ON sessions(user_id, legacy_id)
    WHERE legacy_id IS NOT NULL
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS migration_log (
      name TEXT PRIMARY KEY,
      completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS dsa_problems (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      roadmap_week INTEGER NOT NULL,
      topic TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS mock_question_packs (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      round_type TEXT NOT NULL,
      questions JSONB NOT NULL,
      overall_feedback TEXT,
      total_score DOUBLE PRECISION,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE mock_question_packs
    ADD COLUMN IF NOT EXISTS overall_feedback TEXT
  `;
  await sql`
    ALTER TABLE mock_question_packs
    ADD COLUMN IF NOT EXISTS total_score DOUBLE PRECISION
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS mock_evaluations (
      id SERIAL PRIMARY KEY,
      pack_id TEXT NOT NULL REFERENCES mock_question_packs(id) ON DELETE CASCADE,
      question_index INTEGER NOT NULL,
      answer TEXT NOT NULL,
      feedback TEXT NOT NULL,
      score DOUBLE PRECISION NOT NULL,
      topic TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(pack_id, question_index)
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS sessions_dashboard_idx
    ON sessions(user_id, company, role, session_type, created_at)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS progress_dashboard_idx
    ON progress(user_id, company, role, progress_type, roadmap_week)
  `;
}

export async function getDatabase(): Promise<SqlClient> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "Missing DATABASE_URL. Add a Neon Postgres connection string in your Vercel environment variables.",
    );
  }

  if (!sqlClient) {
    sqlClient = neon<false, false>(connectionString);
  }
  if (!schemaReady) {
    schemaReady = initializeSchema(sqlClient);
  }
  try {
    await schemaReady;
  } catch (error) {
    schemaReady = null;
    throw error;
  }
  return sqlClient;
}

export async function upsertUser(
  sql: SqlClient,
  name: string,
  company: string,
  role: string,
  week: number,
): Promise<number> {
  const rows = await sql`
    INSERT INTO users (name, selected_company, selected_role, roadmap_week)
    VALUES (${name}, ${company}, ${role}, ${week})
    ON CONFLICT (name) DO UPDATE SET
      selected_company = EXCLUDED.selected_company,
      selected_role = EXCLUDED.selected_role,
      roadmap_week = EXCLUDED.roadmap_week
    RETURNING id
  `;
  const userId = rows[0]?.id;
  if (typeof userId !== "number") {
    throw new Error("Could not save the user preferences.");
  }
  return userId;
}

export function problemProgressKey(
  week: number,
  topic: string,
  problemId: string,
) {
  return `dsa_problem:${week}:${topic}:${problemId}`;
}
