import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse, HttpError, readPreferences, requiredString } from "@/lib/api-utils";
import { getDatabase, upsertUser } from "@/lib/db";
import { generateText } from "@/lib/gemini";

export const runtime = "nodejs";

type RoundType = "technical" | "hr";

function readRoundType(value: unknown): RoundType {
  if (value !== "technical" && value !== "hr") {
    throw new HttpError("Round must be technical or hr.", 400);
  }
  return value;
}

function parseQuestions(response: string): string[] {
  const cleaned = response
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new HttpError("Gemini did not return valid JSON questions. Please try again.", 502);
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 5 ||
    parsed.some((question) => typeof question !== "string" || !question.trim())
  ) {
    throw new HttpError("Gemini must return exactly five questions. Please try again.", 502);
  }
  return parsed.map((question: string) => question.trim());
}

function parseScore(feedback: string): number {
  const match = feedback.match(
    /^\s*(?:[-*]\s*)?(?:\*\*)?Score(?:\*\*)?\s*:\s*(\d+(?:\.\d+)?)/im,
  );
  const score = match ? Number(match[1]) : NaN;
  if (!Number.isFinite(score) || score < 0 || score > 10) {
    throw new HttpError(
      "Gemini feedback did not include a valid Score from 0 to 10. Please evaluate again.",
      502,
    );
  }
  return score;
}

function asQuestions(value: unknown): string[] {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      throw new Error("Stored mock interview questions are invalid.");
    }
  }
  if (!Array.isArray(parsed) || parsed.some((question) => typeof question !== "string")) {
    throw new Error("Stored mock interview questions are invalid.");
  }
  return parsed;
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
    const roundType = readRoundType(url.searchParams.get("round"));
    const sql = await getDatabase();
    const userId = await upsertUser(
      sql,
      preferences.userName,
      preferences.company.name,
      preferences.role,
      preferences.week,
    );
    const packs = await sql`
      SELECT id, questions, overall_feedback, total_score
      FROM mock_question_packs
      WHERE user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
        AND round_type = ${roundType}
      ORDER BY created_at DESC
      LIMIT 1
    `;
    const pack = packs[0];
    if (!pack) {
      return NextResponse.json({ pack: null, evaluations: [] });
    }
    const questions = asQuestions(pack.questions);
    const evaluations = await sql`
      SELECT question_index, answer, feedback, score, topic
      FROM mock_evaluations
      WHERE pack_id = ${String(pack.id)}
      ORDER BY question_index
    `;
    return NextResponse.json({
      pack: {
        id: String(pack.id),
        questions,
        overallFeedback: pack.overall_feedback
          ? String(pack.overall_feedback)
          : null,
        totalScore: pack.total_score === null ? null : Number(pack.total_score),
      },
      evaluations: evaluations.map((item) => ({
        questionIndex: Number(item.question_index),
        answer: String(item.answer),
        feedback: String(item.feedback),
        score: Number(item.score),
        topic: String(item.topic),
      })),
    });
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

    if (action === "questions") {
      const roundType = readRoundType(body.round);
      const prompt =
        roundType === "technical"
          ? [
              `Generate exactly 5 technical interview questions for a ${preferences.role} position at ${preferences.company.name}.`,
              `Base them on these topics: ${preferences.company.key_topics.slice(0, 5).join(", ")}.`,
              "Generate one question per topic in the listed order.",
              "Return only a JSON array containing exactly 5 question strings. Do not include answers.",
            ].join("\n")
          : [
              `Generate exactly 5 behavioral interview questions for a ${preferences.role} position at ${preferences.company.name}.`,
              "Focus on collaboration, ownership, problem solving, conflict, and learning.",
              "Return only a JSON array containing exactly 5 question strings. Do not include answers.",
            ].join("\n");
      const questions = parseQuestions(await generateText(prompt));
      const packId = randomUUID();
      await sql`
        INSERT INTO mock_question_packs
          (id, user_id, company, role, round_type, questions)
        VALUES
          (${packId}, ${userId}, ${preferences.company.name}, ${preferences.role}, ${roundType}, ${JSON.stringify(questions)}::jsonb)
      `;
      await sql`
        INSERT INTO sessions (user_id, company, role, session_type, prompt, response)
        VALUES
          (${userId}, ${preferences.company.name}, ${preferences.role}, ${`${roundType}_questions`}, ${prompt}, ${JSON.stringify(questions)})
      `;
      return NextResponse.json({ pack: { id: packId, questions }, evaluations: [] });
    }

    const packId = requiredString(body.packId, "Question set", 80);
    const packRows = await sql`
      SELECT id, round_type, questions
      FROM mock_question_packs
      WHERE id = ${packId}
        AND user_id = ${userId}
        AND company = ${preferences.company.name}
        AND role = ${preferences.role}
    `;
    const pack = packRows[0];
    if (!pack) {
      return NextResponse.json({ error: "That interview question set was not found." }, { status: 404 });
    }
    const questions = asQuestions(pack.questions);
    const roundType = readRoundType(pack.round_type);

    if (action === "evaluate") {
      const questionIndex = Number(body.questionIndex);
      if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= 5) {
        return NextResponse.json({ error: "Choose a valid question." }, { status: 400 });
      }
      const answer = requiredString(body.answer, "Answer", 8000);
      const question = questions[questionIndex];
      const topic =
        roundType === "technical"
          ? preferences.company.key_topics[questionIndex]
          : "Behavioral";
      const prompt = [
        `You are a strict but fair interviewer at ${preferences.company.name} for a ${preferences.role} position.`,
        `The candidate answered: '${answer}' to the question: '${question}'.`,
        "Rate out of 10. Give: Score, What was good, What was missing, Ideal answer summary.",
        "Keep it under 150 words.",
      ].join("\n");
      const feedback = await generateText(prompt);
      const score = parseScore(feedback);
      await sql`
        INSERT INTO mock_evaluations
          (pack_id, question_index, answer, feedback, score, topic)
        VALUES
          (${packId}, ${questionIndex}, ${answer}, ${feedback}, ${score}, ${topic})
        ON CONFLICT (pack_id, question_index) DO UPDATE SET
          answer = EXCLUDED.answer,
          feedback = EXCLUDED.feedback,
          score = EXCLUDED.score,
          topic = EXCLUDED.topic,
          created_at = NOW()
      `;
      await sql`
        INSERT INTO sessions
          (user_id, company, role, session_type, prompt, response, topic, score)
        VALUES
          (${userId}, ${preferences.company.name}, ${preferences.role}, 'mock_interview_evaluation', ${prompt}, ${feedback}, ${topic}, ${score})
      `;
      await sql`
        UPDATE mock_question_packs
        SET overall_feedback = NULL, total_score = NULL
        WHERE id = ${packId}
      `;
      return NextResponse.json({ questionIndex, answer, feedback, score, topic });
    }

    if (action === "overall") {
      const evaluations = await sql`
        SELECT question_index, feedback, score
        FROM mock_evaluations
        WHERE pack_id = ${packId}
        ORDER BY question_index
      `;
      if (evaluations.length !== 5) {
        return NextResponse.json(
          { error: "Evaluate all five answers before requesting overall feedback." },
          { status: 400 },
        );
      }
      const totalScore = evaluations.reduce(
        (total, item) => total + Number(item.score),
        0,
      );
      const prompt = [
        `You are a strict but fair interviewer at ${preferences.company.name} for a ${preferences.role} position.`,
        `The candidate scored ${totalScore.toFixed(1)} out of 50 across five questions.`,
        "Based on the question-by-question evaluations below, give concise overall feedback with strengths, the most important gaps, and actionable next steps.",
        "Keep it under 150 words.",
        "",
        ...evaluations.map(
          (item) =>
            `Question ${Number(item.question_index) + 1} score: ${Number(item.score).toFixed(1)}/10\n${String(item.feedback)}`,
        ),
      ].join("\n\n");
      const feedback = await generateText(prompt);
      await sql`
        INSERT INTO sessions
          (user_id, company, role, session_type, prompt, response, score)
        VALUES
          (${userId}, ${preferences.company.name}, ${preferences.role}, 'mock_interview_total', ${prompt}, ${feedback}, ${totalScore})
      `;
      await sql`
        UPDATE mock_question_packs
        SET overall_feedback = ${feedback}, total_score = ${totalScore}
        WHERE id = ${packId}
      `;
      return NextResponse.json({ totalScore, feedback });
    }

    return NextResponse.json({ error: "Unknown mock interview action." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}
