"use client";

import { useEffect, useMemo, useState } from "react";
import { usePreferences } from "@/components/app-provider";
import { queryString, requestJson } from "@/lib/client-api";

interface MockScore {
  session: number;
  date: string;
  score: number;
  topic: string | null;
}

interface DashboardData {
  problemTarget: number;
  problemsSolved: number;
  mockAverageScore: number;
  mockScores: MockScore[];
  daysActive: number;
  activeToday: boolean;
  streak: number;
  topicsCovered: string[];
  topicsRemaining: string[];
  bestMockTopic: string | null;
  bestMockTopicScore: number | null;
}

function ScoreChart({ scores }: { scores: MockScore[] }) {
  if (!scores.length) {
    return (
      <div className="empty-chart">
        <p>No mock scores yet</p>
        <span>Evaluate interview answers to start your score trend.</span>
      </div>
    );
  }

  const width = 620;
  const height = 220;
  const left = 35;
  const right = 18;
  const top = 17;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const points = scores.map((item, index) => {
    const x =
      left +
      (scores.length === 1 ? plotWidth / 2 : (index / (scores.length - 1)) * plotWidth);
    const y = top + (1 - item.score / 10) * plotHeight;
    return { ...item, x, y };
  });
  const pointList = points.map((point) => `${point.x},${point.y}`).join(" ");

  return (
    <div>
      <svg
        aria-label="Mock interview score history from zero to ten"
        className="line-chart"
        role="img"
        viewBox={`0 0 ${width} ${height}`}
      >
        {[0, 5, 10].map((score) => {
          const y = top + (1 - score / 10) * plotHeight;
          return (
            <g key={score}>
              <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e9edf4" />
              <text x="0" y={y + 4} fill="#95a0b0" fontSize="10">{score}</text>
            </g>
          );
        })}
        {points.length > 1 && (
          <polyline
            fill="none"
            points={pointList}
            stroke="#5265e8"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
          />
        )}
        {points.map((point) => (
          <g key={point.session}>
            <circle cx={point.x} cy={point.y} r="5" fill="#fff" stroke="#5265e8" strokeWidth="3" />
            <text
              x={point.x}
              y={height - 8}
              textAnchor="middle"
              fill="#8994a5"
              fontSize="9"
            >
              {point.date.slice(5)}
            </text>
          </g>
        ))}
      </svg>
      <div className="chart-caption">Scores are recorded for each evaluated answer.</div>
    </div>
  );
}

export default function DashboardPage() {
  const { preferences, ready } = usePreferences();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const query = useMemo(
    () =>
      queryString({
        userName: preferences.userName,
        company: preferences.company,
        role: preferences.role,
        week: preferences.week,
      }),
    [preferences.company, preferences.role, preferences.userName, preferences.week],
  );

  useEffect(() => {
    if (!ready) return;
    let active = true;
    setLoading(true);
    requestJson<DashboardData>(`/api/dashboard?${query}`)
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load dashboard data.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, ready]);

  const readiness = data
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            (data.problemsSolved / data.problemTarget) * 40 +
              (data.mockAverageScore / 10) * 40 +
              (data.daysActive / 14) * 20,
          ),
        ),
      )
    : 0;

  const report = useMemo(() => {
    if (!data) return "";
    const today = new Date().toISOString().slice(0, 10);
    const mockHistory = data.mockScores.length
      ? data.mockScores
          .map(
            (item) =>
              `- Session ${item.session}: ${item.date} | ${item.topic ?? "Untitled topic"} | ${item.score.toFixed(1)}/10`,
          )
          .join("\n")
      : "- No mock interview scores yet.";
    const best = data.bestMockTopic
      ? `${data.bestMockTopic} (${data.bestMockTopicScore?.toFixed(1)}/10 average)`
      : "Not enough mock scores yet";
    return [
      "PlacePrep AI - Preparation Report",
      `Generated: ${today}`,
      `Candidate: ${preferences.userName}`,
      `Company: ${preferences.company}`,
      `Role: ${preferences.role}`,
      `Roadmap week: ${preferences.week}`,
      "",
      `Readiness score: ${readiness}/100`,
      `Problems solved this week: ${data.problemsSolved}/${data.problemTarget}`,
      `Mock average score: ${data.mockAverageScore.toFixed(1)}/10`,
      `Active days in the last 14 days: ${data.daysActive}/14`,
      `Current activity streak: ${data.streak} days`,
      `Most ready for: ${best}`,
      "",
      `Topics covered: ${data.topicsCovered.join(", ") || "None"}`,
      `Topics remaining: ${data.topicsRemaining.join(", ") || "None"}`,
      "",
      "Mock interview score history:",
      mockHistory,
    ].join("\n");
  }, [data, preferences.company, preferences.role, preferences.userName, preferences.week, readiness]);

  function downloadReport() {
    const url = URL.createObjectURL(new Blob([report], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `placeprep_report_${new Date().toISOString().slice(0, 10)}.txt`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">YOUR PROGRESS</p>
        <h1>Preparation dashboard</h1>
        <p className="page-description">
          A clear view of your practice for {preferences.role} at {preferences.company}.
        </p>
      </header>

      {error && <div className="status-message error" role="alert">{error}</div>}
      {loading && <div className="status-message">Loading your preparation data…</div>}
      {data && (
        <>
          <section className="readiness-card">
            <div className="readiness-header">
              <div>
                <p className="eyebrow">READINESS SCORE</p>
                <p className="caption">Based on practice, interview performance, and recent activity.</p>
              </div>
              <div className="readiness-score">{readiness}<span>/100</span></div>
            </div>
            <div className="progress-track" aria-label={`Readiness ${readiness} percent`}>
              <div className="progress-fill" style={{ width: `${readiness}%` }} />
            </div>
          </section>

          <section className="metric-grid section-block">
            <MetricCard
              label="Problems solved"
              value={`${data.problemsSolved}/${data.problemTarget}`}
              foot={`Roadmap week ${preferences.week}`}
            />
            <MetricCard
              label="Mock average"
              value={data.mockScores.length ? `${data.mockAverageScore.toFixed(1)}/10` : "—"}
              foot={`${data.mockScores.length} answers evaluated`}
            />
            <MetricCard
              label="Active days"
              value={`${data.daysActive}/14`}
              foot="Across the last two weeks"
            />
            <MetricCard
              label="Current streak"
              value={formatDays(data.streak)}
              foot={data.activeToday ? "Activity logged today" : "Activity needed today"}
            />
          </section>

          <section className="two-column section-block">
            <div className="card">
              <p className="eyebrow">ROADMAP COVERAGE</p>
              <h2>Topics covered</h2>
              <p className="caption">
                {data.topicsCovered.length} covered · {data.topicsRemaining.length} remaining
              </p>
              <div className="bar-chart">
                <BarRow
                  label="Covered"
                  value={data.topicsCovered.length}
                  total={data.topicsCovered.length + data.topicsRemaining.length}
                />
                <BarRow
                  label="Remaining"
                  value={data.topicsRemaining.length}
                  total={data.topicsCovered.length + data.topicsRemaining.length}
                  remaining
                />
              </div>
              <div className="topic-chart-list" style={{ marginTop: 16 }}>
                {data.topicsCovered.length > 0 ? (
                  data.topicsCovered.map((topic) => (
                    <div className="topic-chart-row" key={topic}>
                      <span>{topic}</span><strong>Covered</strong>
                    </div>
                  ))
                ) : (
                  <p className="caption">Complete topics from your roadmap checklist to see them here.</p>
                )}
              </div>
            </div>

            <div className="card">
              <p className="eyebrow">INTERVIEW PRACTICE</p>
              <h2>Mock score trend</h2>
              <ScoreChart scores={data.mockScores} />
            </div>
          </section>

          <section className="two-column section-block">
            <div className="streak-card">
              <div>
                <p className="eyebrow">ACTIVITY STREAK</p>
                <h3>Consecutive active days</h3>
                <p className="caption">
                  {data.activeToday ? "You have practiced today." : "Log activity today to continue your streak."}
                </p>
              </div>
              <div className="streak-value">{formatDays(data.streak)}</div>
            </div>
            <div className="surface-card best-topic-card">
              <p className="eyebrow">YOUR STRONGEST AREA</p>
              <h2>
                {data.bestMockTopic
                  ? `You are most ready for: ${data.bestMockTopic}`
                  : "Complete mock evaluations to find your strongest topic."}
              </h2>
              {data.bestMockTopic && (
                <p className="caption">
                  Average evaluation score: {data.bestMockTopicScore?.toFixed(1)}/10
                </p>
              )}
            </div>
          </section>

          <button
            className="button download-button"
            disabled={!report}
            onClick={downloadReport}
            type="button"
          >
            Download Report
          </button>
        </>
      )}
    </>
  );
}

function formatDays(days: number) {
  return `${days} ${days === 1 ? "day" : "days"}`;
}

function MetricCard({
  label,
  value,
  foot,
}: {
  label: string;
  value: string;
  foot: string;
}) {
  return (
    <div className="metric-card">
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value}</p>
      <p className="metric-foot">{foot}</p>
    </div>
  );
}

function BarRow({
  label,
  value,
  total,
  remaining = false,
}: {
  label: string;
  value: number;
  total: number;
  remaining?: boolean;
}) {
  const width = total ? (value / total) * 100 : 0;
  return (
    <div className="bar-row">
      <span>{label}</span>
      <div className="bar-track">
        <div
          className={`bar-value${remaining ? " remaining" : ""}`}
          style={{ width: `${width}%` }}
        />
      </div>
      <strong>{value}</strong>
    </div>
  );
}
