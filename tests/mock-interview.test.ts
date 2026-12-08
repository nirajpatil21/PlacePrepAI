import { describe, expect, it } from "vitest";
import {
  asQuestions,
  parseQuestions,
  parseScore,
  readRoundType,
} from "@/lib/mock-interview";
import { HttpError } from "@/lib/api-utils";

const questions = [
  "Question one?",
  "Question two?",
  "Question three?",
  "Question four?",
  "Question five?",
];

describe("readRoundType", () => {
  it.each(["technical", "hr"] as const)("accepts %s", (round) => {
    expect(readRoundType(round)).toBe(round);
  });

  it.each(["Technical", "behavioral", null])("rejects unsupported rounds: %s", (round) => {
    expect(() => readRoundType(round)).toThrowError(HttpError);
  });
});

describe("parseQuestions", () => {
  it("parses exactly five non-empty questions from JSON", () => {
    expect(parseQuestions(JSON.stringify(questions))).toEqual(questions);
  });

  it("accepts fenced JSON and trims whitespace", () => {
    const result = parseQuestions(`\`\`\`json\n${JSON.stringify(questions.map((q) => ` ${q} `))}\n\`\`\``);
    expect(result).toEqual(questions);
  });

  it.each([
    "not json",
    JSON.stringify(questions.slice(0, 4)),
    JSON.stringify([...questions, "Question six?"]),
    JSON.stringify(["Question one?", " ", ...questions.slice(2)]),
    JSON.stringify({ questions }),
  ])("rejects invalid generated questions: %s", (response) => {
    expect(() => parseQuestions(response)).toThrowError(HttpError);
  });
});

describe("parseScore", () => {
  it.each([
    ["Score: 0", 0],
    ["**Score**: 10", 10],
    ["- Score: 7.5/10", 7.5],
  ])("parses a valid score from %s", (feedback, expected) => {
    expect(parseScore(feedback)).toBe(expected);
  });

  it.each([
    "No score included.",
    "Score: -1",
    "Score: 10.1",
    "Score: NaN",
  ])("rejects invalid feedback scores: %s", (feedback) => {
    expect(() => parseScore(feedback)).toThrowError(HttpError);
  });
});

describe("asQuestions", () => {
  it("accepts a stored JSON string or array", () => {
    expect(asQuestions(JSON.stringify(questions))).toEqual(questions);
    expect(asQuestions(questions)).toEqual(questions);
  });

  it.each(["{invalid", ["valid", 42], null])(
    "rejects invalid stored questions: %s",
    (value) => {
      expect(() => asQuestions(value)).toThrow(
        "Stored mock interview questions are invalid.",
      );
    },
  );
});
