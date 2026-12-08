export const WEEKLY_DSA_TOPICS: Record<number, string[]> = {
  1: [
    "Arrays & Strings",
    "Hashing",
    "Two Pointers",
    "Sliding Window",
    "Binary Search",
    "Sorting",
    "Prefix Sums",
  ],
  2: [
    "Linked Lists",
    "Stacks",
    "Queues",
    "Trees",
    "Binary Search Trees",
    "Heaps",
    "Tries",
  ],
  3: [
    "Graph Traversal",
    "Shortest Paths",
    "Backtracking",
    "Dynamic Programming",
    "Greedy Algorithms",
    "Intervals",
    "Union Find",
  ],
  4: [
    "Graph Algorithms",
    "Dynamic Programming",
    "Greedy Algorithms",
    "Backtracking",
    "Heaps",
    "Bit Manipulation",
    "Mixed DSA Review",
  ],
};

export function getRecommendedTopic(week: number, date = new Date()) {
  const topics = WEEKLY_DSA_TOPICS[week];
  if (!topics) {
    throw new Error("Roadmap week must be between 1 and 4.");
  }
  return topics[(date.getDay() + 6) % 7];
}
