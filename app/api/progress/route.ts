import { NextResponse } from "next/server";
import { errorResponse, readPreferences, requiredString } from "@/lib/api-utils";
import { getDatabase, upsertUser } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const preferences = readPreferences({
      userName: url.searchParams.get("userName"),
      company: url.searchParams.get("company"),
      role: url.searchParams.get("role"),
      week: url.searchParams.get("week"),
    });
    const sql = await getDatabase();
    const userId = await upsertUser(
      sql,
      preferences.userName,
      preferences.company.name,
      preferences.role,
      preferences.week,
    );
    const rows = await sql`
      SELECT topic, completed
      FROM progress
      WHERE user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
        AND progress_type = 'topic'
    `;
    const topics: Record<string, boolean> = {};
    for (const row of rows) {
      topics[String(row.topic)] = row.completed === true;
    }
    return NextResponse.json({ topics });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const preferences = readPreferences(body);
    const topic = requiredString(body.topic, "Topic", 200);
    if (!preferences.company.key_topics.includes(topic)) {
      return NextResponse.json({ error: "Choose a topic from the selected company." }, { status: 400 });
    }
    if (typeof body.completed !== "boolean") {
      return NextResponse.json({ error: "Completion must be true or false." }, { status: 400 });
    }

    const sql = await getDatabase();
    const userId = await upsertUser(
      sql,
      preferences.userName,
      preferences.company.name,
      preferences.role,
      preferences.week,
    );
    await sql`
      INSERT INTO progress (user_id, company, role, topic, completed, progress_type)
      VALUES (${userId}, ${preferences.company.name}, ${preferences.role}, ${topic}, ${body.completed}, 'topic')
      ON CONFLICT (user_id, company, role, topic) DO UPDATE SET
        completed = EXCLUDED.completed,
        updated_at = NOW()
    `;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
