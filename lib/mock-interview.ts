import { HttpError } from "@/lib/api-utils";

export type RoundType = "technical" | "hr";

export function readRoundType(value: unknown): RoundType {
  if (value !== "technical" && value !== "hr") {
    throw new HttpError("Round must be technical or hr.", 400);
  }
  return value;
}

export function parseQuestions(response: string): string[] {
  const cleaned = response
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new HttpError(
      "Gemini did not return valid JSON questions. Please try again.",
      502,
    );
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 5 ||
    parsed.some((question) => typeof question !== "string" || !question.trim())
  ) {
    throw new HttpError(
      "Gemini must return exactly five questions. Please try again.",
      502,
    );
  }
  return parsed.map((question: string) => question.trim());
}

export function parseScore(feedback: string): number {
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

export function asQuestions(value: unknown): string[] {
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
  return parsed.filter((question): question is string => typeof question === "string");
}
