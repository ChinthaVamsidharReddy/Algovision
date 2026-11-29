import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";
import { inputList } from "./dp-util";

/** Books on a shelf: for each book, the longest staircase of ever-taller books that can end with it. */
export const lisStory: Story = {
  id: "longest-increasing-subsequence",
  look: "book",
  title: "The Staircase of Books",
  emoji: "📚",
  hook: "Books of different heights stand on a shelf in a fixed order. You may skip books, but you may not rearrange them. What is the longest run of books you can pick that keeps getting taller as you go from left to right? For each book, look back at every earlier book that is shorter: the best staircase ending here is one step more than the best staircase ending at such a book. Write that length under each book, and the biggest length written is the answer.",
  cast: [
    { emoji: "🧑‍🏫", name: "Librarian", means: "i: the book whose staircase is being built" },
    { emoji: "🔙", name: "Earlier book", means: "j: a book before it that might be the previous step" },
    { emoji: "📏", name: "Length", means: "dp[i]: the longest staircase ending at book i" },
  ],
  moral: "dp[i] = 1 + max(dp[j]) over earlier books j that are shorter than book i. Every book looks back at all the ones before it, so it is O(n²); the answer is the biggest dp value.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const books = inputList(trace);
    const dp = step.state.values;
    const n = books.length;
    const roles = rolesOf(step);
    const i = variable(step, "i");
    const j = variable(step, "j");
    const best = variable(step, "best") ?? 0;
    const result = variable(step, "result");
    const cells = dp.length === 0 ? [] : books.map((x, k) => ({ main: String(x), sub: dp[k] === undefined ? "–" : `length ${dp[k]}`, tone: a === "finish" ? (roles.get(k) === "found" ? ("good" as const) : ("plain" as const)) : toneOf(roles.get(k)) }));
    const actors = [];
    if (["loop", "inner-loop", "check", "fill", "update-best"].includes(a) && i !== null && i >= 0 && i < n) actors.push({ id: "i", emoji: "🧑‍🏫", name: "Librarian", at: i, row: "bottom" as const });
    if (["inner-loop", "check", "fill"].includes(a) && j !== null && j >= 0 && j < n) actors.push({ id: "j", emoji: "🔙", name: "Earlier book", at: j });
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = n === 0 ? "No books on the shelf." : `${n} books with heights ${books.join(", ")}. Find the longest staircase of ever-taller books, keeping their order.`;
        break;
      case "base-case":
        says = "The shelf is empty, so the longest staircase has 0 books.";
        banner = { kind: "info", text: "Length 0." };
        break;
      case "init-table":
        says = "Every book on its own is a staircase of length 1, so every length starts at 1.";
        inCode = "dp[i] = 1 for all i";
        break;
      case "loop":
        says = `Build the best staircase that ends with book ${(i ?? 0) + 1}, height ${books[i ?? 0]}.`;
        inCode = "for (i = 1; i < n; i++)";
        break;
      case "inner-loop":
        says = `Look at the earlier book ${(j ?? 0) + 1}, height ${books[j ?? 0]}: could it be the step just before book ${(i ?? 0) + 1}?`;
        inCode = "for (j = 0; j < i; j++)";
        break;
      case "check":
        says = step.explanation;
        inCode = "if (nums[j] < nums[i] && dp[j] + 1 > dp[i])";
        break;
      case "fill":
        says = `Book ${(i ?? 0) + 1} can sit on top of that staircase: its length becomes ${result}.`;
        inCode = "dp[i] = dp[j] + 1";
        break;
      case "update-best":
        says = `The longest staircase so far has ${best} ${best === 1 ? "book" : "books"}.`;
        inCode = "best = max(best, dp[i])";
        break;
      case "finish":
        says = `The longest staircase has ${best} ${best === 1 ? "book" : "books"}.`;
        banner = { kind: "good", text: `Longest: ${best}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Longest so far", text: String(best) } };
  },
};
