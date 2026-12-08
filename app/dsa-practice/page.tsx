"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePreferences } from "@/components/app-provider";
import { requestJson, queryString } from "@/lib/client-api";
import { getRecommendedTopic } from "@/lib/dsa";

interface DsaProblem {
  id: string;
  topic: string;
  difficulty: string;
  content: string;
  week: number;
  solved: boolean;
}

interface DsaResponse {
  problem: DsaProblem | null;
  solvedCount: number;
}

export default function DsaPracticePage() {
  const { preferences, ready } = usePreferences();
  const [problem, setProblem] = useState<DsaProblem | null>(null);
  const [solvedCount, setSolvedCount] = useState(0);
  const [difficulty, setDifficulty] = useState("Medium");
  const [approach, setApproach] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [savingSolved, setSavingSolved] = useState(false);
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
  const recommendedTopic = getRecommendedTopic(preferences.week);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    setLoading(true);
    setError("");
    requestJson<DsaResponse>(`/api/dsa?${queryString(context)}`)
      .then((result) => {
        if (!active) return;
        setProblem(result.problem);
        setSolvedCount(result.solvedCount);
        setApproach("");
        setFeedback("");
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load practice progress.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [context, ready]);

  const generateProblem = useCallback(async () => {
    setGenerating(true);
    setError("");
    setFeedback("");
    setApproach("");
    try {
      const result = await requestJson<{ problem: DsaProblem }>("/api/dsa", {
        method: "POST",
        body: JSON.stringify({
          ...context,
          action: "generate",
          difficulty,
          topic: recommendedTopic,
        }),
      });
      setProblem(result.problem);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate a problem.");
    } finally {
      setGenerating(false);
    }
  }, [context, difficulty, recommendedTopic]);

  const getFeedback = useCallback(async () => {
    if (!problem || !approach.trim()) {
      setError("Write your approach or pseudocode before requesting feedback.");
      return;
    }
    setEvaluating(true);
    setError("");
    try {
      const result = await requestJson<{ feedback: string }>("/api/dsa", {
        method: "POST",
        body: JSON.stringify({
          ...context,
          action: "feedback",
          problemId: problem.id,
          approach,
        }),
      });
      setFeedback(result.feedback);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not evaluate your approach.");
    } finally {
      setEvaluating(false);
    }
  }, [approach, context, problem]);

  const updateSolved = useCallback(async (solved: boolean) => {
    if (!problem) return;
    setSavingSolved(true);
    setError("");
    try {
      const result = await requestJson<{ solved: boolean; solvedCount: number }>(
        "/api/dsa",
        {
          method: "POST",
          body: JSON.stringify({
            ...context,
            action: "solved",
            problemId: problem.id,
            solved,
          }),
        },
      );
      setProblem((current) =>
        current ? { ...current, solved: result.solved } : current,
      );
      setSolvedCount(result.solvedCount);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your progress.");
    } finally {
      setSavingSolved(false);
    }
  }, [context, problem]);

  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">DAILY PRACTICE</p>
        <h1>DSA practice</h1>
        <p className="page-description">
          One focused problem each day, aligned with your current roadmap week.
        </p>
      </header>

      <div className="two-column">
        <section className="card">
          <p className="eyebrow">TODAY&apos;S RECOMMENDATION</p>
          <h2>{recommendedTopic}</h2>
          <p className="muted">
            {preferences.company} · {preferences.role} · Week {preferences.week}
          </p>
          <div className="field-grid" style={{ marginTop: 18 }}>
            <div className="form-field">
              <label htmlFor="difficulty">Difficulty</label>
              <select
                className="form-control"
                id="difficulty"
                onChange={(event) => setDifficulty(event.target.value)}
                value={difficulty}
              >
                {["Easy", "Medium", "Hard"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Weekly target</label>
              <div className="form-control" aria-live="polite">
                {solvedCount}/7 problems solved
              </div>
            </div>
          </div>
          <div className="button-row" style={{ marginTop: 16 }}>
            <button
              className="button primary"
              disabled={generating}
              onClick={generateProblem}
              type="button"
            >
              {generating ? "Generating…" : "Generate DSA Problem"}
            </button>
          </div>
        </section>

        <section className="card">
          <p className="eyebrow">THIS WEEK</p>
          <div className="progress-stat">
            <span>Weekly problem goal</span>
            <strong>{solvedCount} / 7</strong>
          </div>
          <div className="progress-track" aria-label={`${solvedCount} of 7 problems solved`}>
            <div className="progress-fill" style={{ width: `${(solvedCount / 7) * 100}%` }} />
          </div>
          <p className="caption" style={{ marginTop: 12 }}>
            Your DSA topic rotates daily and follows the selected roadmap week.
          </p>
        </section>
      </div>

      {error && <div className="status-message error" role="alert">{error}</div>}
      {loading && <div className="status-message">Loading your saved practice problem…</div>}

      {problem ? (
        <section className="section-block">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{problem.difficulty.toUpperCase()} · WEEK {problem.week}</p>
              <h2>{problem.topic}</h2>
            </div>
            <label className="topic-check">
              <input
                checked={problem.solved}
                disabled={savingSolved}
                onChange={(event) => void updateSolved(event.target.checked)}
                type="checkbox"
              />
              Mark as solved
            </label>
          </div>
          <div className="problem-content">{problem.content}</div>

          <section className="card" style={{ marginTop: 17 }}>
            <h3>Your approach / pseudocode</h3>
            <p className="caption">
              Explain your algorithm, edge cases, and expected complexity.
            </p>
            <textarea
              className="form-control"
              onChange={(event) => setApproach(event.target.value)}
              placeholder="Write your approach here…"
              value={approach}
            />
            <div className="button-row" style={{ marginTop: 12 }}>
              <button
                className="button"
                disabled={evaluating}
                onClick={getFeedback}
                type="button"
              >
                {evaluating ? "Reviewing…" : "Get AI Feedback"}
              </button>
            </div>
            {feedback && (
              <div className="feedback-content" style={{ marginTop: 15 }}>
                {feedback}
              </div>
            )}
          </section>
        </section>
      ) : (
        !loading && (
          <div className="empty-state">
            <span className="empty-icon">⌘</span>
            <h2>Your next practice problem</h2>
            <p>Generate a problem to start today&apos;s practice.</p>
          </div>
        )
      )}
    </>
  );
}
