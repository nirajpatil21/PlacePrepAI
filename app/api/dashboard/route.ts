import { NextResponse } from "next/server";
import { errorResponse, readPreferences } from "@/lib/api-utils";
import { getDatabase, upsertUser } from "@/lib/db";

export const runtime = "nodejs";

function dateKey(value: unknown) {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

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
    const progressRows = await sql`
      SELECT topic, completed, progress_type, roadmap_week
      FROM progress
      WHERE user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
    `;
    const sessionRows = await sql`
      SELECT topic, score, created_at
      FROM sessions
      WHERE user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
        AND session_type = 'mock_interview_evaluation'
        AND score IS NOT NULL
      ORDER BY created_at, id
    `;
    const activeRows = await sql`
      SELECT created_at::date::text AS active_day
      FROM sessions
      WHERE user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
      UNION
      SELECT updated_at::date::text AS active_day
      FROM progress
      WHERE user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
    `;

    const topicStatus = new Map<string, boolean>();
    let problemsSolved = 0;
    for (const row of progressRows) {
      if (row.progress_type === "topic") {
        topicStatus.set(String(row.topic), row.completed === true);
      } else if (
        row.progress_type === "dsa_problem" &&
        Number(row.roadmap_week) === preferences.week &&
        row.completed === true
      ) {
        problemsSolved += 1;
      }
    }
    const topicsCovered = preferences.company.key_topics.filter(
      (topic) => topicStatus.get(topic) === true,
    );
    const topicsRemaining = preferences.company.key_topics.filter(
      (topic) => !topicsCovered.includes(topic),
    );
    const mockScores = sessionRows.map((row, index) => ({
      session: index + 1,
      date: dateKey(row.created_at),
      score: Number(row.score),
      topic: row.topic ? String(row.topic) : null,
    }));
    const mockAverageScore = mockScores.length
      ? mockScores.reduce((total, item) => total + item.score, 0) / mockScores.length
      : 0;
    const topicScores = new Map<string, number[]>();
    for (const item of mockScores) {
      if (item.topic) {
        topicScores.set(item.topic, [...(topicScores.get(item.topic) ?? []), item.score]);
      }
    }
    const topicAverages = Array.from(topicScores, ([topic, scores]) => ({
      topic,
      score: scores.reduce((total, score) => total + score, 0) / scores.length,
    })).sort((left, right) => right.score - left.score);

    const activeDays = new Set(activeRows.map((row) => String(row.active_day)));
    const today = new Date();
    const todayKey = today.toISOString().slice(0, 10);
    const cutoff = new Date(today);
    cutoff.setUTCDate(cutoff.getUTCDate() - 13);
    const cutoffKey = cutoff.toISOString().slice(0, 10);
    const daysActive = Array.from(activeDays).filter(
      (day) => day >= cutoffKey && day <= todayKey,
    ).length;
    const activeToday = activeDays.has(todayKey);
    let streak = 0;
    const streakDate = new Date(today);
    if (!activeToday) {
      streakDate.setUTCDate(streakDate.getUTCDate() - 1);
    }
    while (activeDays.has(streakDate.toISOString().slice(0, 10))) {
      streak += 1;
      streakDate.setUTCDate(streakDate.getUTCDate() - 1);
    }

    return NextResponse.json({
      problemTarget: 7,
      problemsSolved: Math.min(problemsSolved, 7),
      mockAverageScore,
      mockScores,
      daysActive: Math.min(daysActive, 14),
      activeToday,
      streak,
      topicsCovered,
      topicsRemaining,
      bestMockTopic: topicAverages[0]?.topic ?? null,
      bestMockTopicScore: topicAverages[0]?.score ?? null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
