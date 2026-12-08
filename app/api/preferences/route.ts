import { NextResponse } from "next/server";
import { errorResponse, readPreferences, readUserName } from "@/lib/api-utils";
import { getDatabase, upsertUser } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const userName = readUserName(url.searchParams.get("userName"));
    const sql = await getDatabase();
    const rows = await sql`
      SELECT selected_company, selected_role, roadmap_week
      FROM users
      WHERE name = ${userName}
    `;
    return NextResponse.json(rows[0] ?? null);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const preferences = readPreferences(body);
    const sql = await getDatabase();
    const userId = await upsertUser(
      sql,
      preferences.userName,
      preferences.company.name,
      preferences.role,
      preferences.week,
    );
    return NextResponse.json({ ok: true, userId });
  } catch (error) {
    return errorResponse(error);
  }
}
