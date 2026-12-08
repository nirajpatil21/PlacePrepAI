"use client";

import { useEffect, useMemo, useState } from "react";
import { usePreferences } from "@/components/app-provider";
import { getFlashcardsForTopics } from "@/lib/flashcards";
import { companies } from "@/lib/companies";

const STORAGE_PREFIX = "placeprep.flashcards.v1";

export default function FlashcardsPage() {
  const { preferences, ready } = usePreferences();
  const company =
    companies.find((item) => item.name === preferences.company) ?? companies[0];
  const cards = useMemo(
    () => getFlashcardsForTopics(company.key_topics),
    [company],
  );
  const storageKey = `${STORAGE_PREFIX}:${encodeURIComponent(preferences.userName)}:${encodeURIComponent(preferences.company)}:${encodeURIComponent(preferences.role)}`;
  const [loadedKey, setLoadedKey] = useState("");
  const [masteredIds, setMasteredIds] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedTopic, setSelectedTopic] = useState("all");
  const [showAnswer, setShowAnswer] = useState(false);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    if (!ready) return;
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      const ids = Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [];
      setMasteredIds(new Set(ids));
      setCurrentIndex(0);
      setSelectedTopic("all");
      setShowAnswer(false);
      setStorageError("");
      setLoadedKey(storageKey);
    } catch (error) {
      console.error("Could not load flashcard progress.", error);
      setStorageError("Could not load saved flashcard progress from this browser.");
      setMasteredIds(new Set());
      setLoadedKey(storageKey);
    }
  }, [ready, storageKey]);

  useEffect(() => {
    if (loadedKey !== storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(masteredIds)));
    } catch (error) {
      console.error("Could not save flashcard progress.", error);
      setStorageError("Could not save flashcard progress in this browser.");
    }
  }, [loadedKey, masteredIds, storageKey]);

  const topics = useMemo(
    () => Array.from(new Set(cards.map((card) => card.topic))),
    [cards],
  );
  const filteredCards = useMemo(
    () =>
      selectedTopic === "all"
        ? cards
        : cards.filter((card) => card.topic === selectedTopic),
    [cards, selectedTopic],
  );
  const index = filteredCards.length ? currentIndex % filteredCards.length : 0;
  const card = filteredCards[index];
  const masteredCount = filteredCards.filter((item) =>
    masteredIds.has(item.id),
  ).length;

  function move(delta: number) {
    if (!filteredCards.length) return;
    setCurrentIndex(
      (current) =>
        (current + delta + filteredCards.length) % filteredCards.length,
    );
    setShowAnswer(false);
  }

  function markCard(mastered: boolean) {
    if (!card) return;
    setMasteredIds((current) => {
      const next = new Set(current);
      if (mastered) next.add(card.id);
      else next.delete(card.id);
      return next;
    });
    move(1);
  }

  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">QUICK REVISION</p>
        <h1>Interview flashcards</h1>
        <p className="page-description">
          Review core concepts for {preferences.role} at {preferences.company}.
          Your mastered cards are saved in this browser.
        </p>
      </header>

      <section className="card flashcard-controls">
        <div className="form-field">
          <label htmlFor="flashcard-topic">Filter by topic</label>
          <select
            className="form-control"
            disabled={!topics.length}
            id="flashcard-topic"
            onChange={(event) => {
              setSelectedTopic(event.target.value);
              setCurrentIndex(0);
              setShowAnswer(false);
            }}
            value={selectedTopic}
          >
            <option value="all">All topics</option>
            {topics.map((topic) => (
              <option key={topic} value={topic}>{topic}</option>
            ))}
          </select>
        </div>
        <div className="flashcard-progress">
          <div className="progress-stat">
            <span>Mastered in this deck</span>
            <strong>{masteredCount} / {filteredCards.length}</strong>
          </div>
          <div
            className="progress-track"
            aria-label={`${masteredCount} of ${filteredCards.length} flashcards mastered`}
          >
            <div
              className="progress-fill"
              style={{
                width: filteredCards.length
                  ? `${(masteredCount / filteredCards.length) * 100}%`
                  : "0%",
              }}
            />
          </div>
        </div>
      </section>

      {storageError && (
        <div className="status-message error" role="alert">{storageError}</div>
      )}

      {!ready || loadedKey !== storageKey ? (
        <div className="status-message" role="status">Loading your flashcard progress…</div>
      ) : card ? (
        <section className="flashcard-panel" aria-live="polite">
          <div className="flashcard-topline">
            <span className="pill">{card.topic}</span>
            <span className="caption">Card {index + 1} of {filteredCards.length}</span>
          </div>
          <h2>{card.question}</h2>
          {showAnswer ? (
            <div className="flashcard-answer">
              <p className="eyebrow">KEY IDEA</p>
              <p>{card.answer}</p>
            </div>
          ) : (
            <p className="muted">Try to answer out loud before revealing the key idea.</p>
          )}
          <div className="button-row flashcard-main-actions">
            <button
              className="button primary"
              onClick={() => setShowAnswer((visible) => !visible)}
              type="button"
            >
              {showAnswer ? "Hide answer" : "Show answer"}
            </button>
            {showAnswer && (
              <>
                <button
                  className="button"
                  onClick={() => markCard(false)}
                  type="button"
                >
                  Review again
                </button>
                <button
                  className="button"
                  onClick={() => markCard(true)}
                  type="button"
                >
                  I know this
                </button>
              </>
            )}
          </div>
          <div className="flashcard-navigation">
            <button className="button" onClick={() => move(-1)} type="button">
              Previous
            </button>
            <button className="button" onClick={() => move(1)} type="button">
              Next
            </button>
          </div>
        </section>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">?</span>
          <h2>No cards for this company yet</h2>
          <p>Choose another target company or review its topic list.</p>
        </div>
      )}
    </>
  );
}
