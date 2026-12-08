import { NextResponse } from "next/server";
import { errorResponse, readPreferences, readUserName } from "@/lib/api-utils";
import { getDatabase, upsertUser } from "@/lib/db";
import { generateText } from "@/lib/gemini";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const userName = readUserName(url.searchParams.get("userName"));
    const companyName = url.searchParams.get("company") ?? "";
    const role = url.searchParams.get("role") ?? "";
    const preferences = readPreferences({
      userName,
      company: companyName,
      role,
      week: url.searchParams.get("week"),
    });
    const sql = await getDatabase();
    const userId = await upsertUser(
      sql,
      userName,
      preferences.company.name,
      role,
      preferences.week,
    );
    const rows = await sql`
      SELECT response, created_at
      FROM sessions
      WHERE user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${role}
        AND session_type = 'roadmap'
      ORDER BY created_at DESC
      LIMIT 1
    `;
    return NextResponse.json({ roadmap: rows[0]?.response ?? null });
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
    const prompt = [
      `Create a 4-week placement preparation roadmap for a ${preferences.role} role at ${preferences.company.name}.`,
      `Focus on these topics: ${preferences.company.key_topics.join(", ")}.`,
      "Format as Week 1: ... Week 2: ... etc.",
      "Be specific, actionable, and structured for a final-year engineering student.",
    ].join("\n");
    const roadmap = await generateText(prompt);
    await sql`
      INSERT INTO sessions
        (user_id, company, role, session_type, prompt, response)
      VALUES
        (${userId}, ${preferences.company.name}, ${preferences.role}, 'roadmap', ${prompt}, ${roadmap})
    `;
    return NextResponse.json({ roadmap });
  } catch (error) {
    return errorResponse(error);
  }
}
