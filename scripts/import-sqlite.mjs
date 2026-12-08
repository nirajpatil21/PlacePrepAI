import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { getDatabase, upsertUser } from "../lib/db.ts";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sqlitePath = resolve(
  projectRoot,
  process.argv[2] ?? "data/placeprep.db",
);
const companies = JSON.parse(
  await readFile(resolve(projectRoot, "data/companies.json"), "utf8"),
);
const source = new DatabaseSync(sqlitePath);

function hasTable(name) {
  return Boolean(
    source
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(name),
  );
}

function columns(table) {
  if (!hasTable(table)) return new Set();
  return new Set(
    source.prepare(`PRAGMA table_info("${table}")`).all().map((row) => row.name),
  );
}

function value(row, key, fallback) {
  return Object.prototype.hasOwnProperty.call(row, key) && row[key] !== null
    ? row[key]
    : fallback;
}

if (!process.env.DATABASE_URL?.trim()) {
  source.close();
  throw new Error("Set DATABASE_URL before importing the local SQLite database.");
}
if (!hasTable("users")) {
  source.close();
  throw new Error(`No users table found in ${sqlitePath}.`);
}

const sql = await getDatabase();
const migrationName = "local-sqlite-import-v1";
const priorImport = await sql`
  SELECT name FROM migration_log WHERE name = ${migrationName}
`;
if (priorImport.length) {
  source.close();
  throw new Error("The local SQLite database has already been imported.");
}

const userRows = source.prepare("SELECT * FROM users").all();
const userIds = new Map();
for (const row of userRows) {
  const companyName = value(row, "selected_company", companies[0].name);
  const company =
    companies.find((item) => item.name === companyName) ?? companies[0];
  const requestedRole = value(row, "selected_role", company.role_types[0]);
  const role = company.role_types.includes(requestedRole)
    ? requestedRole
    : company.role_types[0];
  const requestedWeek = Number(value(row, "roadmap_week", 1));
  const week =
    Number.isInteger(requestedWeek) && requestedWeek >= 1 && requestedWeek <= 4
      ? requestedWeek
      : 1;
  const userId = await upsertUser(
    sql,
    String(value(row, "name", "Guest")),
    company.name,
    role,
    week,
  );
  userIds.set(Number(row.id), userId);
}

let progressImported = 0;
if (hasTable("progress")) {
  const progressColumns = columns("progress");
  const progressRows = source.prepare("SELECT * FROM progress").all();
  for (const row of progressRows) {
    const userId = userIds.get(Number(row.user_id));
    if (!userId) continue;
    await sql`
      INSERT INTO progress
        (user_id, company, role, topic, completed, progress_type, roadmap_week, problem_id, updated_at)
      VALUES
        (
          ${userId},
          ${String(row.company)},
          ${String(row.role)},
          ${String(row.topic)},
          ${Boolean(Number(row.completed))},
          ${progressColumns.has("progress_type") ? String(value(row, "progress_type", "topic")) : "topic"},
          ${progressColumns.has("roadmap_week") ? value(row, "roadmap_week", null) : null},
          ${progressColumns.has("problem_id") ? value(row, "problem_id", null) : null},
          ${String(value(row, "updated_at", new Date().toISOString()))}::timestamptz
        )
      ON CONFLICT (user_id, company, role, topic) DO UPDATE SET
        completed = EXCLUDED.completed,
        progress_type = EXCLUDED.progress_type,
        roadmap_week = EXCLUDED.roadmap_week,
        problem_id = EXCLUDED.problem_id,
        updated_at = EXCLUDED.updated_at
    `;
    progressImported += 1;
  }
}

let sessionsImported = 0;
if (hasTable("sessions")) {
  const sessionColumns = columns("sessions");
  const sessionRows = source.prepare("SELECT * FROM sessions").all();
  for (const row of sessionRows) {
    const userId = userIds.get(Number(row.user_id));
    if (!userId) continue;
    await sql`
      INSERT INTO sessions
        (user_id, company, role, session_type, prompt, response, topic, score, legacy_id, created_at)
      VALUES
        (
          ${userId},
          ${String(row.company)},
          ${String(row.role)},
          ${String(row.session_type)},
          ${String(value(row, "prompt", ""))},
          ${String(value(row, "response", ""))},
          ${sessionColumns.has("topic") ? value(row, "topic", null) : null},
          ${sessionColumns.has("score") ? value(row, "score", null) : null},
          ${Number(row.id)},
          ${String(value(row, "created_at", new Date().toISOString()))}::timestamptz
        )
      ON CONFLICT (user_id, legacy_id) WHERE legacy_id IS NOT NULL DO NOTHING
    `;
    sessionsImported += 1;
  }
}

await sql`INSERT INTO migration_log (name) VALUES (${migrationName})`;
source.close();
console.log(
  `Imported ${userRows.length} users, ${progressImported} progress rows, and ${sessionsImported} sessions.`,
);
