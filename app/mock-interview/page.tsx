"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePreferences } from "@/components/app-provider";
import { requestJson, queryString } from "@/lib/client-api";

type RoundType = "technical" | "hr";

interface Evaluation {
  questionIndex: number;
  answer: string;
  feedback: string;
  score: number;
  topic: string;
}

interface QuestionPack {
  id: string;
  questions: string[];
  overallFeedback: string | null;
  totalScore: number | null;
}

interface RoundData {
  pack: QuestionPack | null;
  evaluations: Evaluation[];
}

const emptyRounds: Record<RoundType, RoundData> = {
  technical: { pack: null, evaluations: [] },
  hr: { pack: null, evaluations: [] },
};

export default function MockInterviewPage() {
  const { preferences, ready } = usePreferences();
  const [round, setRound] = useState<RoundType>("technical");
  const [rounds, setRounds] = useState(emptyRounds);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState<number | null>(null);
  const [overallLoading, setOverallLoading] = useState(false);
  const [error, setError] = useState("");

  const context = useMemo(
    () => ({
      userName: preferences.userName,
      company: preferences.company,
      role: preferences.role,
      week: preferences.week,
    }),
    [preferences.company, preferences.role, preferences.userName, preferences.week],
  );
  const active = rounds[round];
  const evaluationsByIndex = useMemo(
    () => new Map(active.evaluations.map((item) => [item.questionIndex, item])),
    [active.evaluations],
  );
  const validEvaluations = active.evaluations.filter((item) => {
    const currentAnswer =
      answers[`${round}-${item.questionIndex}`] ?? item.answer;
    return currentAnswer.trim() === item.answer;
  });
  const totalScore = validEvaluations.reduce((total, item) => total + item.score, 0);
  const allEvaluated =
    active.pack?.questions.length === 5 && validEvaluations.length === 5;

  useEffect(() => {
    if (!ready) return;
    let activeRequest = true;
    setLoading(true);
    setError("");
    Promise.all(
      (["technical", "hr"] as const).map((roundType) =>
        requestJson<RoundData>(
          `/api/mock?${queryString({ ...context, round: roundType })}`,
        ),
      ),
    )
      .then(([technical, hr]) => {
        if (!activeRequest) return;
        setRounds({ technical, hr });
        setAnswers((current) => {
          const next = { ...current };
          for (const [roundType, data] of [
            ["technical", technical],
            ["hr", hr],
          ] as const) {
            for (const evaluation of data.evaluations) {
              next[`${roundType}-${evaluation.questionIndex}`] = evaluation.answer;
            }
          }
          return next;
        });
      })
      .catch((cause: unknown) => {
        if (activeRequest) {
          setError(cause instanceof Error ? cause.message : "Could not load interview history.");
        }
      })
      .finally(() => {
        if (activeRequest) setLoading(false);
      });
    return () => {
      activeRequest = false;
    };
  }, [context, ready]);

  const generateQuestions = useCallback(async () => {
    setGenerating(true);
    setError("");
    try {
      const result = await requestJson<RoundData & { pack: QuestionPack }>(
        "/api/mock",
        {
          method: "POST",
          body: JSON.stringify({ ...context, action: "questions", round }),
        },
      );
      setRounds((current) => ({ ...current, [round]: result }));
      setAnswers((current) => {
        const next = { ...current };
        for (let index = 0; index < 5; index += 1) {
          delete next[`${round}-${index}`];
        }
        return next;
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate questions.");
    } finally {
      setGenerating(false);
    }
  }, [context, round]);

  const evaluateAnswer = useCallback(async (questionIndex: number) => {
    const pack = rounds[round].pack;
    const answer = answers[`${round}-${questionIndex}`]?.trim();
    if (!pack || !answer) {
      setError("Write an answer before requesting an evaluation.");
      return;
    }
    setEvaluating(questionIndex);
    setError("");
    try {
      const result = await requestJson<Evaluation>("/api/mock", {
        method: "POST",
        body: JSON.stringify({
          ...context,
          action: "evaluate",
          packId: pack.id,
          questionIndex,
          answer,
        }),
      });
      setRounds((current) => ({
        ...current,
        [round]: {
          ...current[round],
          evaluations: [
            ...current[round].evaluations.filter(
              (item) => item.questionIndex !== questionIndex,
            ),
            result,
          ].sort((left, right) => left.questionIndex - right.questionIndex),
          pack: current[round].pack
            ? { ...current[round].pack!, overallFeedback: null, totalScore: null }
            : null,
        },
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not evaluate this answer.");
    } finally {
      setEvaluating(null);
    }
  }, [answers, context, round, rounds]);

  const requestOverall = useCallback(async () => {
    const pack = rounds[round].pack;
    if (!pack || !allEvaluated) return;
    setOverallLoading(true);
    setError("");
    try {
      const result = await requestJson<{ totalScore: number; feedback: string }>(
        "/api/mock",
        {
          method: "POST",
          body: JSON.stringify({
            ...context,
            action: "overall",
            packId: pack.id,
          }),
        },
      );
      setRounds((current) => ({
        ...current,
        [round]: {
          ...current[round],
          pack: {
            ...current[round].pack!,
            overallFeedback: result.feedback,
            totalScore: result.totalScore,
          },
        },
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate overall feedback.");
    } finally {
      setOverallLoading(false);
    }
  }, [allEvaluated, context, round, rounds]);

  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">INTERVIEW SIMULATION</p>
        <h1>Mock interview</h1>
        <p className="page-description">
          Practice clear, considered answers for {preferences.role} interviews at{" "}
          {preferences.company}.
        </p>
      </header>

      <div className="tab-row" role="tablist" aria-label="Interview round">
        <button
          aria-selected={round === "technical"}
          className="tab-button"
          onClick={() => setRound("technical")}
          role="tab"
          type="button"
        >
          Technical Round
        </button>
        <button
          aria-selected={round === "hr"}
          className="tab-button"
          onClick={() => setRound("hr")}
          role="tab"
          type="button"
        >
          HR Round
        </button>
      </div>

      <section className="surface-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{round === "technical" ? "ROLE-SPECIFIC" : "BEHAVIORAL"}</p>
            <h2>{round === "technical" ? "Technical questions" : "Behavioral questions"}</h2>
            <p className="caption">
              {round === "technical"
                ? "Five questions based on the company’s interview topics."
                : "Five questions about collaboration, ownership, problem solving, conflict, and learning."}
            </p>
          </div>
          <button
            className="button primary"
            disabled={generating}
            onClick={generateQuestions}
            type="button"
          >
            {generating ? "Generating…" : "Generate 5 Questions"}
          </button>
        </div>
      </section>

      {error && <div className="status-message error" role="alert">{error}</div>}
      {loading && <div className="status-message">Loading saved interview session…</div>}

      {active.pack ? (
        <section className="section-block">
          {active.pack.questions.map((question, index) => {
            const answerKey = `${round}-${index}`;
            const savedEvaluation = evaluationsByIndex.get(index);
            const currentAnswer =
              answers[answerKey] ?? savedEvaluation?.answer ?? "";
            const evaluation =
              savedEvaluation && currentAnswer.trim() === savedEvaluation.answer
                ? savedEvaluation
                : undefined;
            return (
              <article className="question-card" key={`${active.pack!.id}-${index}`}>
                <div className="question-number">QUESTION {index + 1}</div>
                <h3>{question}</h3>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void evaluateAnswer(index);
                  }}
                >
                  <textarea
                    className="form-control"
                    onChange={(event) =>
                      setAnswers((current) => ({
                        ...current,
                        [answerKey]: event.target.value,
                      }))
                    }
                    placeholder="Write a specific, structured answer…"
                    value={currentAnswer}
                  />
                  <button
                    className="button"
                    disabled={evaluating === index}
                    type="submit"
                  >
                    {evaluating === index ? "Evaluating…" : "Evaluate answer"}
                  </button>
                </form>
                {evaluation && (
                  <div className="evaluation-result">
                    <div className="score-box">Score {evaluation.score}/10</div>
                    <div className="feedback-content">{evaluation.feedback}</div>
                  </div>
                )}
              </article>
            );
          })}

          {validEvaluations.length > 0 && (
            <section className="mock-summary">
              <div>
                <p className="eyebrow">ROUND SCORE</p>
                <h2>{totalScore.toFixed(1)} / 50</h2>
                <p className="caption">
                  {validEvaluations.length} of 5 answers evaluated
                  {allEvaluated ? ` · ${(totalScore / 5).toFixed(1)} / 10 average` : ""}
                </p>
              </div>
              {allEvaluated && !active.pack.overallFeedback && (
                <button
                  className="button primary"
                  disabled={overallLoading}
                  onClick={requestOverall}
                  type="button"
                >
                  {overallLoading ? "Preparing feedback…" : "Get overall feedback"}
                </button>
              )}
            </section>
          )}
          {active.pack.overallFeedback && (
            <section className="card">
              <p className="eyebrow">OVERALL FEEDBACK</p>
              <h2>
                Total mock score: {(active.pack.totalScore ?? totalScore).toFixed(1)} / 50
              </h2>
              <div className="feedback-content">{active.pack.overallFeedback}</div>
            </section>
          )}
        </section>
      ) : (
        !loading && (
          <div className="empty-state">
            <span className="empty-icon">◉</span>
            <h2>Start your {round === "technical" ? "technical" : "HR"} round</h2>
            <p>Generate five questions to begin practicing.</p>
          </div>
        )
      )}
    </>
  );
}
