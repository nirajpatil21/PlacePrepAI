export interface Flashcard {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

const cardBank: Record<string, Array<{ question: string; answer: string }>> = {
  DSA: [
    {
      question: "When is a sliding-window technique useful?",
      answer:
        "Use it for contiguous ranges in an array or string when the range can be expanded or contracted while maintaining a condition. It often reduces repeated work from O(n^2) to O(n).",
    },
    {
      question: "When does breadth-first search find a shortest path?",
      answer:
        "BFS finds a path with the fewest edges in an unweighted graph. It explores nodes level by level; for weighted edges, use an algorithm such as Dijkstra's instead.",
    },
  ],
  SQL: [
    {
      question: "What is the difference between WHERE and HAVING?",
      answer:
        "WHERE filters rows before grouping. HAVING filters groups after GROUP BY and can use aggregate results such as COUNT(*) or SUM(amount).",
    },
    {
      question: "How do you find the second-highest distinct salary?",
      answer:
        "Rank distinct salaries in descending order with DENSE_RANK(), then select rank 2. This handles duplicate salaries without skipping the second distinct value.",
    },
  ],
  "System Design": [
    {
      question: "When would you add a cache to a service?",
      answer:
        "Cache frequently read data when lower latency or reduced load is valuable. Define a freshness or invalidation strategy first, and consider cache misses, stale data, and eviction.",
    },
    {
      question: "What is the difference between horizontal and vertical scaling?",
      answer:
        "Vertical scaling adds resources to one machine. Horizontal scaling adds machines or instances and usually requires load balancing and a design that handles distributed state.",
    },
  ],
  DBMS: [
    {
      question: "What does ACID stand for in database transactions?",
      answer:
        "Atomicity, Consistency, Isolation, and Durability: a transaction is all-or-nothing, preserves rules, behaves safely alongside concurrent work, and remains committed after a failure.",
    },
    {
      question: "What is a database index, and what is its trade-off?",
      answer:
        "An index is an auxiliary structure that speeds up selected reads. It takes storage and adds work to inserts, updates, and deletes, so indexes should match real query patterns.",
    },
  ],
  OOP: [
    {
      question: "When is composition preferable to inheritance?",
      answer:
        "Prefer composition when behavior can be assembled from independent collaborators. It reduces tight coupling to a base-class hierarchy and makes implementations easier to replace or test.",
    },
  ],
  "Operating Systems": [
    {
      question: "How does a process differ from a thread?",
      answer:
        "A process has its own address space and resources. Threads run within a process and share its memory, while each thread keeps its own execution state such as a stack.",
    },
  ],
  "Computer Networks": [
    {
      question: "When would you choose TCP over UDP?",
      answer:
        "Choose TCP when ordered, reliable delivery and congestion control are important. UDP avoids connection setup and delivery guarantees, which can suit latency-sensitive protocols that handle loss themselves.",
    },
  ],
  Aptitude: [
    {
      question: "A value increases by 20% and then decreases by 20%. Is it back to its original value?",
      answer:
        "No. Starting at 100, the increase gives 120; decreasing 120 by 20% gives 96. The net change is a 4% decrease.",
    },
  ],
  Communication: [
    {
      question: "How can you make a technical explanation easier to follow?",
      answer:
        "Start with the goal and a concise summary, explain the key decisions in order, define unfamiliar terms, and check that the listener has enough context before adding detail.",
    },
  ],
  "Programming Fundamentals": [
    {
      question: "What is the purpose of a program invariant?",
      answer:
        "An invariant is a condition that remains true at a defined point in an algorithm or loop. It helps justify correctness and can guide initialization, iteration, and termination.",
    },
  ],
  "Coding Fundamentals": [
    {
      question: "What edge cases should you check for in an array algorithm?",
      answer:
        "Consider an empty array, one element, duplicates, negative values if allowed, already ordered or reverse-ordered input, and values at the supported limits.",
    },
  ],
  "Cloud Fundamentals": [
    {
      question: "Why are stateless services easier to scale horizontally?",
      answer:
        "Any healthy instance can handle a request when session state is stored in a shared service or carried by the client. This avoids routing every user to one particular instance.",
    },
  ],
  Python: [
    {
      question: "Why should mutable default arguments be avoided in Python?",
      answer:
        "Default values are evaluated once when the function is defined. A mutable default can therefore retain changes across calls; use None and create a fresh object inside the function.",
    },
  ],
  Behavioral: [
    {
      question: "How should you structure an answer about a past challenge?",
      answer:
        "Use STAR: describe the Situation and Task briefly, explain the Actions you personally took, then share a specific Result and what you learned.",
    },
    {
      question: "How can you answer a question about a mistake?",
      answer:
        "Choose a real, bounded example. Take responsibility, explain how you addressed the impact, and focus on the concrete process change or lesson that prevents a repeat.",
    },
  ],
  "Data Modeling": [
    {
      question: "What is the purpose of normalization in relational data modeling?",
      answer:
        "Normalization organizes related facts to reduce duplication and update anomalies. Denormalization may be justified later for measured read-performance needs.",
    },
  ],
  "Leadership Principles": [
    {
      question: "How can you show ownership in an interview answer?",
      answer:
        "Describe the outcome you were accountable for, the actions you took beyond simply identifying the issue, how you involved others, and the measurable result.",
    },
  ],
  "Product Thinking": [
    {
      question: "How would you decide whether a new product feature is successful?",
      answer:
        "Connect the feature to a user problem, define a primary outcome metric and guardrail metrics, establish a baseline, and evaluate results for the intended user segment.",
    },
  ],
};

function topicId(topic: string) {
  return topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function getFlashcardsForTopics(topics: readonly string[]): Flashcard[] {
  return topics.flatMap((topic) =>
    (cardBank[topic] ?? []).map((card, index) => ({
      ...card,
      id: `${topicId(topic)}-${index + 1}`,
      topic,
    })),
  );
}
