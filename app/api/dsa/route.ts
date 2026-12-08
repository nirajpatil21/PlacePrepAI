import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse, readPreferences, requiredString } from "@/lib/api-utils";
import { getDatabase, upsertUser } from "@/lib/db";
import { WEEKLY_DSA_TOPICS } from "@/lib/dsa";
import { generateText } from "@/lib/gemini";
import {
  getProblemSolved,
  getSolvedCount,
  setProblemSolved,
} from "@/lib/progress";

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
      SELECT id, topic, difficulty, content, roadmap_week
      FROM dsa_problems
      WHERE user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
        AND roadmap_week = ${preferences.week}
      ORDER BY created_at DESC
      LIMIT 1
    `;
    const row = rows[0];
    const problem = row
      ? {
          id: String(row.id),
          topic: String(row.topic),
          difficulty: String(row.difficulty),
          content: String(row.content),
          week: Number(row.roadmap_week),
          solved: await getProblemSolved(
            sql,
            userId,
            preferences.company.name,
            preferences.role,
            preferences.week,
            String(row.topic),
            String(row.id),
          ),
        }
      : null;
    const solvedCount = await getSolvedCount(
      sql,
      userId,
      preferences.company.name,
      preferences.role,
      preferences.week,
    );
    return NextResponse.json({ problem, solvedCount });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const preferences = readPreferences(body);
    const action = requiredString(body.action, "Action", 40);
    const sql = await getDatabase();
    const userId = await upsertUser(
      sql,
      preferences.userName,
      preferences.company.name,
      preferences.role,
      preferences.week,
    );

    if (action === "generate") {
      const difficulty = requiredString(body.difficulty, "Difficulty", 20);
      if (!["Easy", "Medium", "Hard"].includes(difficulty)) {
        return NextResponse.json({ error: "Choose Easy, Medium, or Hard difficulty." }, { status: 400 });
      }
      const topic = requiredString(body.topic, "Topic", 100);
      if (!WEEKLY_DSA_TOPICS[preferences.week].includes(topic)) {
        return NextResponse.json({ error: "Choose the recommended topic for this week." }, { status: 400 });
      }
      const prompt = [
        `Generate a ${difficulty.toLowerCase()} level ${topic} problem for a placement interview at ${preferences.company.name}.`,
        "Include: problem statement, constraints, 2 examples. Do not give the solution.",
        "For each example, clearly show the input and output.",
      ].join("\n");
      const content = await generateText(prompt);
      const id = randomUUID();
      await sql`
        INSERT INTO dsa_problems
          (id, user_id, company, role, roadmap_week, topic, difficulty, content)
        VALUES
          (${id}, ${userId}, ${preferences.company.name}, ${preferences.role}, ${preferences.week}, ${topic}, ${difficulty}, ${content})
      `;
      await sql`
        INSERT INTO sessions (user_id, company, role, session_type, prompt, response, topic)
        VALUES (${userId}, ${preferences.company.name}, ${preferences.role}, 'dsa_problem', ${prompt}, ${content}, ${topic})
      `;
      return NextResponse.json({
        problem: { id, topic, difficulty, content, week: preferences.week, solved: false },
      });
    }

    const problemId = requiredString(body.problemId, "Problem", 80);
    const problemRows = await sql`
      SELECT id, topic, content, roadmap_week
      FROM dsa_problems
      WHERE id = ${problemId}
        AND user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
    `;
    const problem = problemRows[0];
    if (!problem) {
      return NextResponse.json({ error: "That practice problem was not found." }, { status: 404 });
    }
    const problemWeek = Number(problem.roadmap_week);
    const topic = String(problem.topic);

    if (action === "feedback") {
      const approach = requiredString(body.approach, "Approach", 8000);
      const prompt = [
        "You are a DSA placement interviewer. Evaluate the candidate's approach for the problem below.",
        "Return these sections: Correctness assessment; Time complexity; Space complexity.",
        "If the approach is wrong, give a hint without revealing the full solution.",
        "If it is right, describe an optimized approach. Do not provide full code.",
        "",
        `Problem:\n${String(problem.content)}`,
        `Candidate approach / pseudocode:\n${approach}`,
      ].join("\n\n");
      const feedback = await generateText(prompt);
      await sql`
        INSERT INTO sessions (user_id, company, role, session_type, prompt, response, topic)
        VALUES (${userId}, ${preferences.company.name}, ${preferences.role}, 'dsa_feedback', ${prompt}, ${feedback}, ${topic})
      `;
      return NextResponse.json({ feedback });
    }

    if (action === "solved") {
      if (typeof body.solved !== "boolean") {
        return NextResponse.json({ error: "Solved status must be true or false." }, { status: 400 });
      }
      await setProblemSolved(
        sql,
        userId,
        preferences.company.name,
        preferences.role,
        problemWeek,
        topic,
        problemId,
        body.solved,
      );
      const solvedCount = await getSolvedCount(
        sql,
        userId,
        preferences.company.name,
        preferences.role,
        problemWeek,
      );
      const solved = await getProblemSolved(
        sql,
        userId,
        preferences.company.name,
        preferences.role,
        problemWeek,
        topic,
        problemId,
      );
      return NextResponse.json({ solved, solvedCount });
    }

    return NextResponse.json({ error: "Unknown DSA practice action." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}
