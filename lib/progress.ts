import type { NeonQueryFunction } from "@neondatabase/serverless";
import { problemProgressKey } from "@/lib/db";

type SqlClient = NeonQueryFunction<false, false>;

export async function getSolvedCount(
  sql: SqlClient,
  userId: number,
  company: string,
  role: string,
  week: number,
) {
  const rows = await sql`
    SELECT COUNT(*) AS count
    FROM progress
    WHERE user_id = ${userId}
      AND company = ${company}
      AND role = ${role}
      AND progress_type = 'dsa_problem'
      AND roadmap_week = ${week}
      AND completed = TRUE
  `;
  return Math.min(Number(rows[0]?.count ?? 0), 7);
}

export async function getProblemSolved(
  sql: SqlClient,
  userId: number,
  company: string,
  role: string,
  week: number,
  topic: string,
  problemId: string,
) {
  const key = problemProgressKey(week, topic, problemId);
  const rows = await sql`
    SELECT completed
    FROM progress
    WHERE user_id = ${userId}
      AND company = ${company}
      AND role = ${role}
      AND topic = ${key}
  `;
  return rows[0]?.completed === true;
}

export async function setProblemSolved(
  sql: SqlClient,
  userId: number,
  company: string,
  role: string,
  week: number,
  topic: string,
  problemId: string,
  solved: boolean,
) {
  const key = problemProgressKey(week, topic, problemId);
  await sql`
    INSERT INTO progress
      (user_id, company, role, topic, completed, progress_type, roadmap_week, problem_id)
    VALUES
      (${userId}, ${company}, ${role}, ${key}, ${solved}, 'dsa_problem', ${week}, ${problemId})
    ON CONFLICT (user_id, company, role, topic) DO UPDATE SET
      completed = EXCLUDED.completed,
      updated_at = NOW()
  `;
}
