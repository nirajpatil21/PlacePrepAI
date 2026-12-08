"use client";

import Link from "next/link";
import { companies } from "@/lib/companies";
import { usePreferences } from "@/components/app-provider";

const quickLinks = [
  {
    href: "/roadmap",
    icon: "◷",
    title: "Build your roadmap",
    description: "A focused four-week plan for your target role.",
  },
  {
    href: "/dsa-practice",
    icon: "⌘",
    title: "Practice DSA",
    description: "Work through a fresh, week-aligned coding problem.",
  },
  {
    href: "/flashcards",
    icon: "◇",
    title: "Review flashcards",
    description: "Revise company-relevant concepts and track what you know.",
  },
  {
    href: "/mock-interview",
    icon: "◉",
    title: "Take a mock interview",
    description: "Practice technical and behavioral rounds.",
  },
  {
    href: "/dashboard",
    icon: "▥",
    title: "Track your readiness",
    description: "See your progress, streak, and score trends.",
  },
];

export default function HomePage() {
  const { preferences } = usePreferences();
  const company =
    companies.find((item) => item.name === preferences.company) ?? companies[0];
  const greeting =
    preferences.userName && preferences.userName !== "Guest"
      ? `, ${preferences.userName}`
      : "";

  return (
    <>
      <section className="hero-card">
        <p className="eyebrow">YOUR NEXT OPPORTUNITY STARTS HERE</p>
        <h1>Prepare with a plan. Show up with confidence{greeting}.</h1>
        <p>
          Build the skills and interview habits for your next placement.
          Your workspace is tailored to {preferences.role} interviews at{" "}
          {preferences.company}.
        </p>
        <div className="hero-actions">
          <Link className="button primary" href="/roadmap">Open my roadmap <span aria-hidden="true">→</span></Link>
          <Link className="button" href="/mock-interview">Practice an interview</Link>
        </div>
      </section>

      <div className="home-grid">
        <section className="card">
          <p className="eyebrow">CURRENT TARGET</p>
          <h2>{preferences.company}</h2>
          <p className="muted">
            {company.company_type} company · {preferences.role}
          </p>
          <div className="company-summary">
            {company.interview_rounds.map((round) => (
              <span className="pill" key={round}>{round}</span>
            ))}
          </div>
          <h3>Key preparation topics</h3>
          <div className="company-summary">
            {company.key_topics.slice(0, 7).map((topic) => (
              <span className="topic-pill" key={topic}>{topic}</span>
            ))}
          </div>
        </section>

        <section className="card">
          <p className="eyebrow">YOUR ROUTINE</p>
          <h2>Small steps, steady progress</h2>
          <p className="muted">
            Keep your week focused: one DSA problem each day, plus regular
            practice explaining how you think.
          </p>
          <div className="status-message">
            Current roadmap week <strong>{preferences.week}</strong> · target{" "}
            <strong>7 problems</strong> this week
          </div>
        </section>
      </div>

      <section className="page-heading" style={{ marginTop: 29 }}>
        <p className="eyebrow">PREPARATION WORKSPACE</p>
        <h2>Pick up where you left off</h2>
      </section>
      <div className="two-column">
        {quickLinks.map((item) => (
          <Link className="card-link" href={item.href} key={item.href}>
            <span className="card-icon" aria-hidden="true">{item.icon}</span>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
