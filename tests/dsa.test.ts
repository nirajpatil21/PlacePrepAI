import { describe, expect, it } from "vitest";
import { getRecommendedTopic, WEEKLY_DSA_TOPICS } from "@/lib/dsa";

describe("getRecommendedTopic", () => {
  it("cycles through the week's seven topics starting on Monday", () => {
    const monday = new Date(2024, 0, 1);
    for (const [weekText, topics] of Object.entries(WEEKLY_DSA_TOPICS)) {
      const week = Number(weekText);
      for (let day = 0; day < 7; day += 1) {
        const date = new Date(monday);
        date.setDate(monday.getDate() + day);
        expect(getRecommendedTopic(week, date)).toBe(topics[day]);
      }
    }
  });

  it.each([0, 5, -1])("rejects a week outside the roadmap: %s", (week) => {
    expect(() => getRecommendedTopic(week)).toThrow(
      "Roadmap week must be between 1 and 4.",
    );
  });
});
