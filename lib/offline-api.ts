"use client";

import { companies, type Company } from "@/lib/companies";
import { WEEKLY_DSA_TOPICS } from "@/lib/dsa";

interface OfflineProblem {
  id: string;
  topic: string;
  difficulty: string;
  content: string;
  week: number;
  solved: boolean;
}

interface OfflinePack {
  id: string;
  questions: string[];
  overallFeedback: string | null;
  totalScore: number | null;
}

interface OfflineEvaluation {
  questionIndex: number;
  answer: string;
  feedback: string;
  score: number;
  topic: string;
  date: string;
}

interface OfflineStore {
  preferences: Record<string, {
    selected_company: string;
    selected_role: string;
    roadmap_week: number;
  }>;
  roadmaps: Record<string, string>;
  topics: Record<string, Record<string, boolean>>;
  problems: Record<string, OfflineProblem[]>;
  packs: Record<string, OfflinePack>;
  evaluations: Record<string, OfflineEvaluation[]>;
  activity: Record<string, string[]>;
}

interface Scope {
  userName: string;
  company: Company;
  role: string;
  week: number;
  key: string;
}

const STORAGE_KEY = "placeprep.offline.v1";
const emptyStore = (): OfflineStore => ({
  preferences: {},
  roadmaps: {},
  topics: {},
  problems: {},
  packs: {},
  evaluations: {},
  activity: {},
});

function readStore(): OfflineStore {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return emptyStore();

  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Saved demo data is invalid. Clear this site's browser data and try again.");
  }
  return { ...emptyStore(), ...(parsed as Partial<OfflineStore>) };
}

function writeStore(store: OfflineStore) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function recordFromBody(init?: RequestInit): Record<string, unknown> {
  if (typeof init?.body !== "string") return {};
  const parsed: unknown = JSON.parse(init.body);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Request data must be a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

function getScope(values: Record<string, unknown>): Scope {
  const userName =
    typeof values.userName === "string" && values.userName.trim()
      ? values.userName.trim().slice(0, 80)
      : "Guest";
  const companyName = typeof values.company === "string" ? values.company : "";
  const company = companies.find((item) => item.name === companyName);
  if (!company) throw new Error("Choose a supported company.");

  const role = typeof values.role === "string" ? values.role : "";
  if (!company.role_types.includes(role)) {
    throw new Error("Choose a role offered for the selected company.");
  }
  const week = Number(values.week ?? 1);
  if (!Number.isInteger(week) || week < 1 || week > 4) {
    throw new Error("Roadmap week must be between 1 and 4.");
  }

  return {
    userName,
    company,
    role,
    week,
    key: JSON.stringify([userName, company.name, role]),
  };
}

function scopeFromQuery(url: URL): Scope {
  return getScope({
    userName: url.searchParams.get("userName"),
    company: url.searchParams.get("company"),
    role: url.searchParams.get("role"),
    week: url.searchParams.get("week"),
  });
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function markActive(store: OfflineStore, scope: Scope) {
  const dates = new Set(store.activity[scope.key] ?? []);
  dates.add(today());
  store.activity[scope.key] = Array.from(dates).sort();
}

function buildRoadmap(scope: Scope) {
  const { company, role } = scope;
  const weekPlans = [
    ["Build a baseline", "Review core concepts and take a short diagnostic quiz."],
    ["Practice deliberately", "Solve timed problems and explain each decision aloud."],
    ["Apply your knowledge", "Complete a role-focused mini-project and a mock round."],
    ["Polish and rehearse", "Review weak areas, revise notes, and run a full interview simulation."],
  ];

  return weekPlans
    .map(([title, action], index) => {
      const week = index + 1;
      const start = index * 3;
      const topics = company.key_topics.slice(start, start + 3);
      const focus = topics.length ? topics.join(", ") : company.key_topics.join(", ");
      const demoNote = week === 1 ? "Offline sample plan; connect Gemini for a generated plan.\n" : "";
      return [
        `Week ${week}: ${title}`,
        `${demoNote}Focus: ${focus}.`,
        `For your ${role} target at ${company.name}: ${action}`,
        "Study in 45-minute blocks, write down one takeaway, and finish the week by reviewing mistakes.",
      ].join("\n");
    })
    .join("\n\n");
}

function buildProblem(topic: string, difficulty: string) {
  const constraints = `Constraints: 1 <= input size <= ${difficulty === "Hard" ? "200,000" : difficulty === "Medium" ? "50,000" : "10,000"}. Aim for an efficient solution and state its time and space complexity.`;

  if (/graph|travers|shortest|union/i.test(topic)) {
    return [
      `Offline demo problem — ${topic}`,
      "Given an undirected graph with n labeled vertices and a list of edges, determine the minimum number of edges in a path from start to destination. Return -1 if no path exists.",
      constraints,
      "Example 1\nInput: n = 5, edges = [[0,1],[1,2],[0,3],[3,4]], start = 0, destination = 2\nOutput: 2",
      "Example 2\nInput: n = 3, edges = [[0,1]], start = 0, destination = 2\nOutput: -1",
    ].join("\n\n");
  }
  if (/tree|trie/i.test(topic)) {
    return [
      `Offline demo problem — ${topic}`,
      "Given the root of a binary tree, return its minimum depth: the number of nodes along the shortest path from the root to a leaf.",
      constraints,
      "Example 1\nInput: root = [3,9,20,null,null,15,7]\nOutput: 2",
      "Example 2\nInput: root = [1,null,2]\nOutput: 2",
    ].join("\n\n");
  }
  if (/interval/i.test(topic)) {
    return [
      `Offline demo problem — ${topic}`,
      "Given a list of intervals, merge every pair that overlaps and return the resulting non-overlapping intervals in ascending order.",
      constraints,
      "Example 1\nInput: intervals = [[1,3],[2,6],[8,10]]\nOutput: [[1,6],[8,10]]",
      "Example 2\nInput: intervals = [[1,4],[4,5]]\nOutput: [[1,5]]",
    ].join("\n\n");
  }
  if (/binary search/i.test(topic)) {
    return [
      `Offline demo problem — ${topic}`,
      "Given a sorted array of distinct integers and a target, return the target's index or -1 if it is not present.",
      constraints,
      "Example 1\nInput: nums = [-1,0,3,5,9,12], target = 9\nOutput: 4",
      "Example 2\nInput: nums = [-1,0,3,5,9,12], target = 2\nOutput: -1",
    ].join("\n\n");
  }
  if (/dynamic|greedy|backtracking/i.test(topic)) {
    return [
      `Offline demo problem — ${topic}`,
      "Given coin denominations and a target amount, return the fewest coins needed to make that amount. Return -1 when it cannot be made. You may use each denomination any number of times.",
      constraints,
      "Example 1\nInput: coins = [1,2,5], amount = 11\nOutput: 3",
      "Example 2\nInput: coins = [2], amount = 3\nOutput: -1",
    ].join("\n\n");
  }
  if (/linked|stack|queue/i.test(topic)) {
    return [
      `Offline demo problem — ${topic}`,
      "Given a string containing only '(', ')', '{', '}', '[' and ']', determine whether every opening bracket is closed by the same type of bracket in the correct order.",
      constraints,
      "Example 1\nInput: s = \"([])\"\nOutput: true",
      "Example 2\nInput: s = \"([)]\"\nOutput: false",
    ].join("\n\n");
  }
  return [
    `Offline demo problem — ${topic}`,
    "Given an integer array and a target, return the indices of two distinct elements whose values add up to the target. Exactly one answer exists.",
    constraints,
    "Example 1\nInput: nums = [2,7,11,15], target = 9\nOutput: [0,1]",
    "Example 2\nInput: nums = [3,2,4], target = 6\nOutput: [1,2]",
  ].join("\n\n");
}

function getSolvedCount(problems: OfflineProblem[], week: number) {
  return Math.min(
    problems.filter((problem) => problem.week === week && problem.solved).length,
    7,
  );
}

function questionList(scope: Scope, round: string) {
  if (round === "hr") {
    return [
      "Tell me about a time you worked through a difficult team disagreement.",
      "Describe a project where you took ownership beyond your assigned tasks.",
      "Tell me about a mistake you made and how you changed your process afterward.",
      "How do you prioritize when two important deadlines conflict?",
      "What is a skill you recently learned, and how did you apply it?",
    ];
  }
  return scope.company.key_topics.slice(0, 5).map(
    (topic) =>
      `Explain a core ${topic} concept, describe when you would use it, and walk through a small example.`,
  );
}

function activityDates(store: OfflineStore, scope: Scope) {
  return new Set(store.activity[scope.key] ?? []);
}

function dashboardData(store: OfflineStore, scope: Scope) {
  const topicStatus = store.topics[scope.key] ?? {};
  const topicsCovered = scope.company.key_topics.filter((topic) => topicStatus[topic]);
  const topicsRemaining = scope.company.key_topics.filter((topic) => !topicStatus[topic]);
  const problemsSolved = getSolvedCount(store.problems[scope.key] ?? [], scope.week);
  const evaluations = Object.entries(store.evaluations)
    .filter(([key]) => key.startsWith(`${scope.key}|`))
    .flatMap(([, items]) => items);
  const mockScores = evaluations
    .slice()
    .sort((left, right) => left.date.localeCompare(right.date))
    .map((item, index) => ({
      session: index + 1,
      date: item.date,
      score: item.score,
      topic: item.topic,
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

  const activeDays = activityDates(store, scope);
  const currentDate = new Date();
  const todayKey = today();
  const cutoff = new Date(currentDate);
  cutoff.setUTCDate(cutoff.getUTCDate() - 13);
  const cutoffKey = cutoff.toISOString().slice(0, 10);
  const daysActive = Array.from(activeDays).filter(
    (day) => day >= cutoffKey && day <= todayKey,
  ).length;
  const activeToday = activeDays.has(todayKey);
  let streak = 0;
  const streakDate = new Date(currentDate);
  if (!activeToday) streakDate.setUTCDate(streakDate.getUTCDate() - 1);
  while (activeDays.has(streakDate.toISOString().slice(0, 10))) {
    streak += 1;
    streakDate.setUTCDate(streakDate.getUTCDate() - 1);
  }

  return {
    problemTarget: 7,
    problemsSolved,
    mockAverageScore,
    mockScores,
    daysActive: Math.min(daysActive, 14),
    activeToday,
    streak,
    topicsCovered,
    topicsRemaining,
    bestMockTopic: topicAverages[0]?.topic ?? null,
    bestMockTopicScore: topicAverages[0]?.score ?? null,
  };
}

function getQueryScope(url: URL) {
  return scopeFromQuery(url);
}

export function requestOfflineJson<T>(
  path: string,
  init?: RequestInit,
): T {
  if (typeof window === "undefined") {
    throw new Error("Browser-local demo mode is only available in a browser.");
  }
  const url = new URL(path, window.location.origin);
  const method = (init?.method ?? "GET").toUpperCase();
  const body = recordFromBody(init);
  const store = readStore();

  if (url.pathname === "/api/preferences") {
    if (method === "GET") {
      const name = url.searchParams.get("userName") || "Guest";
      return (store.preferences[name] ?? null) as T;
    }
    const scope = getScope(body);
    store.preferences[scope.userName] = {
      selected_company: scope.company.name,
      selected_role: scope.role,
      roadmap_week: scope.week,
    };
    writeStore(store);
    return { ok: true } as T;
  }

  const scope =
    method === "GET" ? getQueryScope(url) : getScope(body);
  const baseKey = scope.key;

  if (url.pathname === "/api/roadmap") {
    if (method === "GET") {
      return { roadmap: store.roadmaps[baseKey] ?? null } as T;
    }
    const roadmap = buildRoadmap(scope);
    store.roadmaps[baseKey] = roadmap;
    writeStore(store);
    return { roadmap } as T;
  }

  if (url.pathname === "/api/progress") {
    if (method === "GET") {
      return { topics: store.topics[baseKey] ?? {} } as T;
    }
    const topic = typeof body.topic === "string" ? body.topic : "";
    if (!scope.company.key_topics.includes(topic)) {
      throw new Error("Choose a topic from the selected company.");
    }
    if (typeof body.completed !== "boolean") {
      throw new Error("Completion must be true or false.");
    }
    store.topics[baseKey] = { ...(store.topics[baseKey] ?? {}), [topic]: body.completed };
    markActive(store, scope);
    writeStore(store);
    return { ok: true } as T;
  }

  if (url.pathname === "/api/dsa") {
    const problems = store.problems[baseKey] ?? [];
    if (method === "GET") {
      const problem =
        problems.filter((item) => item.week === scope.week).at(-1) ?? null;
      return { problem, solvedCount: getSolvedCount(problems, scope.week) } as T;
    }

    const action = typeof body.action === "string" ? body.action : "";
    if (action === "generate") {
      const difficulty = typeof body.difficulty === "string" ? body.difficulty : "";
      const topic = typeof body.topic === "string" ? body.topic : "";
      if (!["Easy", "Medium", "Hard"].includes(difficulty)) {
        throw new Error("Choose Easy, Medium, or Hard difficulty.");
      }
      if (!(WEEKLY_DSA_TOPICS[scope.week] ?? []).includes(topic)) {
        throw new Error("Choose the recommended topic for this week.");
      }
      const problem: OfflineProblem = {
        id: crypto.randomUUID(),
        topic,
        difficulty,
        content: buildProblem(topic, difficulty),
        week: scope.week,
        solved: false,
      };
      problems.push(problem);
      store.problems[baseKey] = problems;
      markActive(store, scope);
      writeStore(store);
      return { problem } as T;
    }

    const problemId = typeof body.problemId === "string" ? body.problemId : "";
    const problemIndex = problems.findIndex((item) => item.id === problemId);
    if (problemIndex < 0) throw new Error("That practice problem was not found.");
    if (action === "solved") {
      if (typeof body.solved !== "boolean") {
        throw new Error("Solved status must be true or false.");
      }
      problems[problemIndex].solved = body.solved;
      store.problems[baseKey] = problems;
      markActive(store, scope);
      writeStore(store);
      return {
        solved: body.solved,
        solvedCount: getSolvedCount(problems, problems[problemIndex].week),
      } as T;
    }
    if (action === "feedback") {
      const approach = typeof body.approach === "string" ? body.approach.trim() : "";
      if (!approach) throw new Error("Write your approach or pseudocode before requesting feedback.");
      const detailed = approach.length >= 100;
      const feedback = [
        "Offline demo feedback — this heuristic is not an AI evaluation.",
        "",
        `Correctness assessment: ${detailed ? "Your explanation has enough detail to review; validate the edge cases against the examples." : "Add more detail about the algorithm and how it handles edge cases."}`,
        `Time complexity: State how runtime grows with input size; a useful target for ${problems[problemIndex].topic} is often O(n log n) or better, depending on the exact approach.`,
        "Space complexity: Include auxiliary data structures and whether their size grows with the input.",
        detailed
          ? "Optimized approach: Explain why your chosen data structure avoids repeated work, then justify its complexity."
          : "Hint: Trace a small example by hand, then identify the invariant or data structure that avoids repeated work.",
      ].join("\n");
      markActive(store, scope);
      writeStore(store);
      return { feedback } as T;
    }
    throw new Error("Unknown DSA practice action.");
  }

  if (url.pathname === "/api/mock") {
    const requestedRound =
      method === "GET"
        ? url.searchParams.get("round") ?? ""
        : typeof body.round === "string"
          ? body.round
          : "";
    const action = typeof body.action === "string" ? body.action : "";
    const packId = typeof body.packId === "string" ? body.packId : "";
    const round =
      requestedRound ||
      (["technical", "hr"] as const).find(
        (roundType) => store.packs[`${baseKey}|${roundType}`]?.id === packId,
      ) ||
      "";
    if (round !== "technical" && round !== "hr") {
      throw new Error("Round must be technical or hr.");
    }
    const roundKey = `${baseKey}|${round}`;
    if (method === "GET") {
      return {
        pack: store.packs[roundKey] ?? null,
        evaluations: store.evaluations[roundKey] ?? [],
      } as T;
    }

    if (action === "questions") {
      const pack: OfflinePack = {
        id: crypto.randomUUID(),
        questions: questionList(scope, round),
        overallFeedback: null,
        totalScore: null,
      };
      store.packs[roundKey] = pack;
      store.evaluations[roundKey] = [];
      markActive(store, scope);
      writeStore(store);
      return { pack, evaluations: [] } as T;
    }

    const pack = store.packs[roundKey];
    if (!pack || pack.id !== body.packId) {
      throw new Error("That interview question set was not found.");
    }
    if (action === "evaluate") {
      const questionIndex = Number(body.questionIndex);
      const answer = typeof body.answer === "string" ? body.answer.trim() : "";
      if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= 5) {
        throw new Error("Choose a valid question.");
      }
      if (!answer) throw new Error("Write an answer before requesting an evaluation.");
      const wordCount = answer.split(/\s+/).filter(Boolean).length;
      const score = Math.max(3, Math.min(9, Math.round(wordCount / 15) + 3));
      const topic =
        round === "technical"
          ? scope.company.key_topics[questionIndex]
          : "Behavioral";
      const evaluation: OfflineEvaluation = {
        questionIndex,
        answer,
        feedback: [
          "Offline demo feedback — this heuristic is not an AI evaluation.",
          `Score: ${score}/10`,
          wordCount >= 35
            ? "What was good: You provided enough detail to make your reasoning and contribution visible."
            : "What was missing: Add a concrete example, your specific actions, and the result.",
          "Next step: Structure the answer clearly and support key claims with a measurable detail.",
        ].join("\n"),
        score,
        topic,
        date: today(),
      };
      const evaluations = store.evaluations[roundKey] ?? [];
      const existing = evaluations.findIndex((item) => item.questionIndex === questionIndex);
      if (existing < 0) evaluations.push(evaluation);
      else evaluations[existing] = evaluation;
      store.evaluations[roundKey] = evaluations.sort(
        (left, right) => left.questionIndex - right.questionIndex,
      );
      pack.overallFeedback = null;
      pack.totalScore = null;
      markActive(store, scope);
      writeStore(store);
      return evaluation as T;
    }
    if (action === "overall") {
      const evaluations = store.evaluations[roundKey] ?? [];
      if (evaluations.length !== 5) {
        throw new Error("Evaluate all five answers before requesting overall feedback.");
      }
      const totalScore = evaluations.reduce((total, item) => total + item.score, 0);
      const feedback =
        "Offline demo summary — not AI-generated. Review the strongest answers, add measurable outcomes to shorter responses, and practice delivering each answer in a clear beginning-to-end structure.";
      pack.overallFeedback = feedback;
      pack.totalScore = totalScore;
      markActive(store, scope);
      writeStore(store);
      return { totalScore, feedback } as T;
    }
    throw new Error("Unknown mock interview action.");
  }

  if (url.pathname === "/api/dashboard" && method === "GET") {
    return dashboardData(store, scope) as T;
  }

  throw new Error("No browser-local demo handler exists for this request.");
}
