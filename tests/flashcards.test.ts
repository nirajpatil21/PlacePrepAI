import { describe, expect, it } from "vitest";
import { getFlashcardsForTopics } from "@/lib/flashcards";

describe("getFlashcardsForTopics", () => {
  it("returns cards in topic order with stable unique IDs", () => {
    const cards = getFlashcardsForTopics(["DSA", "SQL"]);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.map((card) => card.topic)).toEqual(["DSA", "DSA", "SQL", "SQL"]);
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
    expect(cards).toEqual(getFlashcardsForTopics(["DSA", "SQL"]));
  });

  it("skips unknown topics without returning malformed cards", () => {
    expect(getFlashcardsForTopics(["Unknown Topic"])).toEqual([]);
  });
});
