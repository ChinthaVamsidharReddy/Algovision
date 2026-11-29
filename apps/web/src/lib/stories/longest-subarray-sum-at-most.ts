import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf, windowKids } from "./string-util";

/** A shelf of books: stretch a frame over neighbouring books as long as their total weight stays within the limit. */
export const longestSubarraySumAtMostStory: Story = {
  id: "longest-subarray-sum-at-most",
  look: "book",
  title: "The Overloaded Shelf",
  emoji: "📚",
  hook: "A shelf can hold only so much weight, and the books on it have different weights. What is the longest stretch of neighbouring books whose total weight stays within the limit? Open a frame from the left and keep adding the next book on the right. When the total becomes too heavy, take books off the left end until the load is allowed again. After each step the frame holds the longest allowed stretch ending at the new book, so the biggest frame ever seen is the answer.",
  cast: [
    { emoji: "👧", name: "Right", means: "right: the newest book in the frame" },
    { emoji: "👦", name: "Left", means: "left: the oldest book in the frame" },
    { emoji: "⚖️", name: "Load", means: "sum: the weight of the books in the frame" },
    { emoji: "🏆", name: "Record", means: "best: the longest allowed frame so far" },
  ],
  moral: "Expand the right end, and shrink the left end while the sum is over the limit. Each book enters and leaves the window once, so it is O(n). This works because all numbers are not negative.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const n = v.length;
    const roles = rolesOf(step);
    const left = variable(step, "left");
    const right = variable(step, "right");
    const sum = variable(step, "sum") ?? 0;
    const best = variable(step, "best") ?? 0;
    const target = variable(step, "target") ?? (typeof trace.input?.target === "number" ? trace.input.target : 0);
    const len = variable(step, "len");
    const cells = v.map((x, k) => ({ main: String(x), sub: `book ${k + 1}`, tone: left !== null && right !== null && k >= left && k <= right ? ("hit" as const) : toneOf(roles.get(k)) === "dim" ? ("dim" as const) : toneOf(roles.get(k)) }));
    const actors = a === "finish" || left === null || right === null ? [] : windowKids(left <= right ? left : null, right, n, ["Oldest", "Newest"]);
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} books with weights ${v.join(", ")}. The shelf holds at most ${target}. Find the longest stretch that fits.`;
        break;
      case "init":
        says = "The frame is empty: left at the first book, nothing on the shelf, and the best length is 0.";
        inCode = "left = 0; sum = 0; best = 0";
        break;
      case "add":
        says = `Add book ${(right ?? 0) + 1}, weight ${v[right ?? 0]}. The frame now weighs ${sum}.`;
        inCode = "sum += nums[right]";
        break;
      case "shrink-check":
        says = sum > target ? `${sum} is above the limit ${target}: too heavy, so take books off the left end.` : `${sum} is within the limit ${target}: the frame is allowed.`;
        inCode = "while (sum > target)";
        break;
      case "shrink":
        says = `Take the oldest book off. The load drops to ${sum} and the left end moves to book ${(left ?? 0) + 1}.`;
        inCode = "sum -= nums[left++]";
        break;
      case "measure":
        says = len === 0 ? "The frame is empty: even a single book is too heavy. Length 0." : `The allowed frame holds ${len} ${len === 1 ? "book" : "books"}.`;
        inCode = "len = right - left + 1";
        break;
      case "update-best":
        says = (len ?? 0) > best ? `${len} beats the record, so it becomes the new best.` : `${len} does not beat the record of ${best}.`;
        inCode = "best = max(best, len)";
        break;
      case "finish":
        says = best === 0 ? `No book fits within ${target}, so the answer is 0.` : `The longest stretch within ${target} is ${best} ${best === 1 ? "book" : "books"}.`;
        banner = { kind: best > 0 ? "good" : "info", text: `Longest: ${best}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Load · limit · best", text: `${sum} · ${target} · ${best}` } };
  },
};
