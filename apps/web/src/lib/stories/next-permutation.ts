import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** Books on a shelf: find the last place where the shelf stops being "falling", swap in the next bigger book, and put the tail in smallest order. */
export const nextPermutationStory: Story = {
  id: "next-permutation",
  look: "book",
  title: "The Bookshelf Rearranger",
  emoji: "📚",
  hook: "Books stand on a shelf, and there is a dictionary-order list of every way to arrange them. What is the very next arrangement after this one? Walk in from the right while the books are getting shorter and shorter: that tail is already the biggest it can be. The first book that is shorter than the one to its right is the pivot. Swap it with the smallest book to its right that is still taller than it, then turn the tail around so it is as small as possible.",
  cast: [
    { emoji: "🧑‍🏫", name: "Pivot", means: "i: the first book from the right that breaks the falling run" },
    { emoji: "🔍", name: "Swapper", means: "j: the smallest taller book to its right" },
    { emoji: "🔁", name: "Turner", means: "lo and hi: reversing the tail" },
  ],
  moral: "Find the pivot (the last ascent), swap it with the next larger value to its right, then reverse the descending tail. That gives the next permutation in O(n) with no extra memory.",
  frame(step): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const roles = rolesOf(step);
    const n = v.length;
    const i = variable(step, "i");
    const j = variable(step, "j");
    const lo = variable(step, "lo");
    const hi = variable(step, "hi");
    const cells = v.map((x, k) => ({ main: String(x), sub: `place ${k + 1}`, tone: a === "finish" ? ("good" as const) : toneOf(roles.get(k)) }));
    const actors = [];
    if (["init", "find-pivot", "find-swap", "swap"].includes(a) && i !== null && i >= 0 && i < n) actors.push({ id: "p", emoji: "🧑‍🏫", name: "Pivot", at: i, row: "bottom" as const });
    if (["find-swap", "swap"].includes(a) && j !== null && j >= 0 && j < n) actors.push({ id: "j", emoji: "🔍", name: "Swapper", at: j });
    if (["reverse-init", "reverse"].includes(a) && lo !== null && hi !== null && lo >= 0 && hi < n) actors.push({ id: "l", emoji: "🔁", name: "Turner", at: lo, row: "bottom" as const }, { id: "h", emoji: "🔁", name: "Turner", at: hi });
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} books on the shelf: ${v.join(", ")}. Find the next larger arrangement in dictionary order.`;
        break;
      case "init":
        says = "Start at the second book from the right and look for the pivot: the first book that is shorter than its right-hand neighbour.";
        inCode = "i = n - 2";
        break;
      case "find-pivot":
        says = i === null || i < 0 ? "No book is shorter than its right-hand neighbour, so the shelf is already the last arrangement and wraps around to the first." : v[i]! < v[i + 1]! ? `Book ${v[i]} is shorter than ${v[i + 1]}, so place ${i + 1} is the pivot. Everything right of it falls in height.` : `Book ${v[i]} is not shorter than ${v[i + 1]}, so the tail is still falling. Move one place left.`;
        inCode = "while (i >= 0 && nums[i] >= nums[i + 1]) i--";
        break;
      case "find-swap":
        says = j !== null ? `Scan from the right for the smallest book that is still taller than the pivot. Looking at place ${j + 1}, book ${v[j]}.` : step.explanation;
        inCode = "while (nums[j] <= nums[i]) j--";
        break;
      case "swap":
        says = `Swap the pivot with book ${v[i ?? 0]}. The shelf is now ${v.join(", ")}.`;
        inCode = "swap(nums[i], nums[j])";
        break;
      case "reverse-init":
        says = `Everything right of the pivot is falling, which is the biggest order. Turn that tail around (places ${(lo ?? 0) + 1} to ${(hi ?? 0) + 1}) to make it the smallest.`;
        inCode = "lo = i + 1; hi = n - 1";
        break;
      case "reverse":
        says = `Swap the books at both ends of the tail, ${v[lo ?? 0]} and ${v[hi ?? 0]}, and move inward.`;
        inCode = "swap(nums[lo++], nums[hi--])";
        break;
      case "finish":
        says = `The next arrangement is ${v.join(", ")}.`;
        banner = { kind: "good", text: `Next: ${v.join(", ")}` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Pivot place", text: i === null || i < 0 ? "none" : String(i + 1) } };
  },
};
