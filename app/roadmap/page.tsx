"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePreferences } from "@/components/app-provider";
import { requestJson, queryString } from "@/lib/client-api";
import { companies } from "@/lib/companies";

interface RoadmapResponse {
  roadmap: string | null;
}

interface ProgressResponse {
  topics: Record<string, boolean>;
}

function splitRoadmap(roadmap: string) {
  const matches = Array.from(
    roadmap.matchAll(/\bWeek\s+([1-4])\s*:\s*/gi),
  );
  if (!matches.length) {
    return [{ title: "Your four-week roadmap", content: roadmap }];
  }
  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = matches[index + 1]?.index ?? roadmap.length;
    return {
      title: `Week ${match[1]}`,
      content: roadmap.slice(start, end).trim().replace(/^\*+|\*+$/g, ""),
    };
  });
}

export default function RoadmapPage() {
  const { preferences, ready, updatePreferences } = usePreferences();
  const company =
    companies.find((item) => item.name === preferences.company) ?? companies[0];
  const [roadmap, setRoadmap] = useState("");
  const [topics, setTopics] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const context = useMemo(
    () => ({
      userName: preferences.userName,
      company: company.name,
      role: preferences.role,
      week: preferences.week,
    }),
    [company.name, preferences.role, preferences.userName, preferences.week],
  );

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const query = queryString(context);
    setLoading(true);
    setError("");
    Promise.all([
      requestJson<RoadmapResponse>(`/api/roadmap?${query}`),
      requestJson<ProgressResponse>(`/api/progress?${query}`),
    ])
      .then(([savedRoadmap, savedTopics]) => {
        if (!active) return;
        setRoadmap(savedRoadmap.roadmap ?? "");
        setTopics(savedTopics.topics);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load your roadmap.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [context, ready]);

  const generateRoadmap = useCallback(async () => {
    setGenerating(true);
    setError("");
    try {
      const result = await requestJson<RoadmapResponse>("/api/roadmap", {
        method: "POST",
        body: JSON.stringify(context),
      });
      setRoadmap(result.roadmap ?? "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate the roadmap.");
    } finally {
      setGenerating(false);
    }
  }, [context]);

  const toggleTopic = useCallback(async (topic: string) => {
    const completed = !topics[topic];
    setTopics((current) => ({ ...current, [topic]: completed }));
    setError("");
    try {
      await requestJson("/api/progress", {
        method: "POST",
        body: JSON.stringify({ ...context, topic, completed }),
      });
    } catch (cause) {
      setTopics((current) => ({ ...current, [topic]: !completed }));
      setError(cause instanceof Error ? cause.message : "Could not save topic progress.");
    }
  }, [context, topics]);

  const completedCount = company.key_topics.filter((topic) => topics[topic]).length;
  const roadmapSections = roadmap ? splitRoadmap(roadmap) : [];

  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">PERSONALIZED PLAN</p>
        <h1>Your interview roadmap</h1>
        <p className="page-description">
          A practical four-week preparation plan for your target company and role.
        </p>
      </header>

      <section className="card">
        <div className="field-grid">
          <div className="form-field">
            <label htmlFor="roadmap-week">Current roadmap week</label>
            <select
              className="form-control"
              id="roadmap-week"
              value={preferences.week}
              onChange={(event) => {
                setError("");
                updatePreferences({ week: Number(event.target.value) });
              }}
            >
              {[1, 2, 3, 4].map((week) => (
                <option key={week} value={week}>Week {week}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label>Interview rounds</label>
            <div className="company-summary" style={{ margin: 0 }}>
              {company.interview_rounds.map((round) => (
                <span className="pill" key={round}>{round}</span>
              ))}
            </div>
          </div>
        </div>
        <p className="caption" style={{ margin: "15px 0 7px" }}>
          Topics tailored to {preferences.role} at {company.name}
        </p>
        <div className="company-summary">
          {company.key_topics.map((topic) => (
            <span className="topic-pill" key={topic}>{topic}</span>
          ))}
        </div>
        <div className="button-row" style={{ marginTop: 18 }}>
          <button
            className="button primary"
            disabled={generating}
            onClick={generateRoadmap}
            type="button"
          >
            {generating ? "Generating…" : "Generate My Roadmap"}
          </button>
        </div>
      </section>

      {error && <div className="status-message error" role="alert">{error}</div>}
      {loading && <div className="status-message">Loading saved roadmap and topic progress…</div>}

      {roadmapSections.length > 0 && (
        <section className="section-block">
          <div className="section-heading">
            <div>
              <p className="eyebrow">YOUR PLAN</p>
              <h2>Four-week roadmap</h2>
            </div>
          </div>
          {roadmapSections.map((section, index) => (
            <details className="roadmap-week" key={`${section.title}-${index}`} open={index === 0}>
              <summary>{section.title}</summary>
              <div className="roadmap-week-content">{section.content}</div>
            </details>
          ))}
        </section>
      )}

      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">TRACK YOUR COVERAGE</p>
            <h2>Topic checklist</h2>
          </div>
          <span className="pill">{completedCount} of {company.key_topics.length} covered</span>
        </div>
        <div className="progress-track" aria-label="Topic completion">
          <div
            className="progress-fill"
            style={{ width: `${(completedCount / company.key_topics.length) * 100}%` }}
          />
        </div>
        <div className="topic-grid" style={{ marginTop: 14 }}>
          {company.key_topics.map((topic) => (
            <label className="topic-check" key={topic}>
              <input
                checked={Boolean(topics[topic])}
                onChange={() => void toggleTopic(topic)}
                type="checkbox"
              />
              <span>{topic}</span>
            </label>
          ))}
        </div>
      </section>
    </>
  );

}
