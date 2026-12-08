"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { companies } from "@/lib/companies";
import { usePreferences } from "@/components/app-provider";

const navigation = [
  { href: "/", label: "Overview", icon: "⌂" },
  { href: "/roadmap", label: "Roadmap", icon: "◷" },
  { href: "/dsa-practice", label: "DSA Practice", icon: "⌘" },
  { href: "/flashcards", label: "Flashcards", icon: "◇" },
  { href: "/mock-interview", label: "Mock Interview", icon: "◉" },
  { href: "/dashboard", label: "Dashboard", icon: "▥" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const { preferences, ready, demoMode, updatePreferences } = usePreferences();
  const selectedCompany =
    companies.find((company) => company.name === preferences.company) ?? companies[0];

  if (!ready) {
    return (
      <div className="loading-screen" role="status">
        Loading your preparation workspace…
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="PlacePrep AI home">
          <span className="brand-mark">P</span>
          <span>
            <strong>PlacePrep</strong>
            <small>AI interview prep</small>
          </span>
        </Link>

        <div className="sidebar-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                className={`side-nav-link${active ? " active" : ""}`}
                href={item.href}
                key={item.href}
                aria-current={active ? "page" : undefined}
              >
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-rule" />
        <div className="sidebar-label">YOUR TARGET</div>
        <label className="field-label" htmlFor="candidate-name">Your name</label>
        <input
          aria-label="Your name"
          id="candidate-name"
          className="control"
          value={preferences.userName}
          maxLength={80}
          onChange={(event) =>
            updatePreferences({ userName: event.target.value })
          }
          placeholder="Your name"
        />
        <label className="field-label" htmlFor="target-company">Company</label>
        <select
          aria-label="Target company"
          id="target-company"
          className="control"
          value={preferences.company}
          onChange={(event) =>
            updatePreferences({ company: event.target.value })
          }
        >
          {companies.map((company) => (
            <option key={company.name} value={company.name}>
              {company.name}
            </option>
          ))}
        </select>
        <label className="field-label" htmlFor="target-role">Role</label>
        <select
          aria-label="Target role"
          id="target-role"
          className="control"
          value={preferences.role}
          onChange={(event) => updatePreferences({ role: event.target.value })}
        >
          {selectedCompany.role_types.map((role) => (
            <option key={role} value={role}>{role}</option>
          ))}
        </select>
        <div className="target-badge">
          <span className="status-dot" />
          <span>
            Preparing for
            <strong>{preferences.company}</strong>
          </span>
        </div>
        <div className="sidebar-foot">
          <span className="avatar">{(preferences.userName || "G")[0].toUpperCase()}</span>
          <span className="sidebar-foot-name">{preferences.userName || "Guest"}</span>
          <span className="online-indicator" aria-label="Workspace ready" />
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb">Placement preparation <span>/</span> Workspace</div>
          <div
            className={`topbar-status${demoMode ? " demo-status" : ""}`}
            title={
              demoMode
                ? "Offline sample content and progress are saved in this browser."
                : "Your workspace is connected to its configured services."
            }
          >
            <span className="status-dot" />
            {demoMode ? "Local demo mode" : "Personalized plan"}
          </div>
        </header>
        <main className="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
