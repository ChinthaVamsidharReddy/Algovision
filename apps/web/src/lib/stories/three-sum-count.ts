import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** Three friends have to sum to zero: fix one, and let two others close in from both ends of the sorted rest. */
export const threeSumCountStory: Story = {
  id: "three-sum-count",
  look: "person",
  title: "Three Friends Who Balance Out",
  emoji: "🧑‍🤝‍🧑",
  hook: "Kids stand in a line sorted by a number each carries, some negative and some positive. Find groups of three whose numbers add up to exactly zero. Pick one kid as the anchor. The other two come from the kids after the anchor: one starts at the left end, one at the right end. Too big a total? The right kid steps left. Too small? The left kid steps right. A total of zero is a team, and then both step inward to look for more. An anchor that repeats the previous one is skipped so the same team is not counted twice.",
  cast: [
    { emoji: "⚓", name: "Anchor", means: "i: the kid fixed for this round" },
    { emoji: "👦", name: "Left", means: "left: the smaller partner" },
    { emoji: "👧", name: "Right", means: "right: the larger partner" },
  ],
  moral: "Sort, fix one value, and use two pointers on the rest: sum too big moves the right pointer left, too small moves the left pointer right. O(n²) instead of O(n³), and skipping repeated values avoids counting duplicates.",
  frame(step): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const n = v.length;
    const roles = rolesOf(step);
    const i = variable(step, "i");
    const left = variable(step, "left");
    const right = variable(step, "right");
    const sum = variable(step, "sum");
    const count = variable(step, "count") ?? 0;
    const cells = v.map((x, k) => ({ main: String(x), sub: `kid ${k + 1}`, tone: toneOf(roles.get(k)) }));
    const actors = [];
    if (i !== null && i >= 0 && i < n && a !== "finish") actors.push({ id: "a", emoji: "⚓", name: "Anchor", at: i, row: "bottom" as const });
    if (left !== null && left >= 0 && left < n && a !== "finish" && !["outer", "skip-dup-i"].includes(a)) actors.push({ id: "l", emoji: "👦", name: "Left", at: left, row: "bottom" as const });
    if (right !== null && right >= 0 && right < n && a !== "finish" && !["outer", "skip-dup-i"].includes(a)) actors.push({ id: "r", emoji: "👧", name: "Right", at: right });
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} kids in sorted order: ${v.join(", ")}. Count the different teams of three whose numbers add up to zero.`;
        break;
      case "init-count":
        says = "No teams found yet.";
        inCode = "count = 0";
        break;
      case "outer":
        says = `Make kid ${(i ?? 0) + 1} (number ${v[i ?? 0]}) the anchor. The two partners must add up to ${-(v[i ?? 0] ?? 0)}.`;
        inCode = "for (i = 0; i < n - 2; i++)";
        break;
      case "skip-dup-i":
        says = `Kid ${(i ?? 0) + 1} has the same number as the one before, so any team with this anchor was already counted. Skip.`;
        inCode = "if (i > 0 && nums[i] == nums[i - 1]) continue";
        break;
      case "init-pointers":
        says = `The left partner starts just after the anchor (kid ${(left ?? 0) + 1}) and the right partner at the far end (kid ${(right ?? 0) + 1}).`;
        inCode = "left = i + 1; right = n - 1";
        break;
      case "loop":
        says = "The two partners have not met yet, so keep searching.";
        inCode = "while (left < right)";
        break;
      case "sum":
        says = `Add the three kids: ${v[i ?? 0]} + ${v[left ?? 0]} + ${v[right ?? 0]} = ${sum}.`;
        inCode = "sum = nums[i] + nums[left] + nums[right]";
        break;
      case "check-zero":
        says = sum === 0 ? "The total is zero: a team!" : `The total is ${sum}, not zero.`;
        inCode = "if (sum == 0)";
        break;
      case "found":
        says = `Team number ${count} found. Both partners step inward to look for more.`;
        inCode = "count++; left++; right--";
        break;
      case "skip-dup":
        says = "The next partner has the same number as the one just used, so skip it to avoid counting the same team twice.";
        break;
      case "check-neg":
        says = `The total ${sum} is below zero.`;
        inCode = "else if (sum < 0)";
        break;
      case "move-left":
        says = `The total is too small, so the left partner steps right to a bigger number (kid ${(left ?? 0) + 1}).`;
        inCode = "left++";
        break;
      case "move-right":
        says = `The total is too big, so the right partner steps left to a smaller number (kid ${(right ?? 0) + 1}).`;
        inCode = "right--";
        break;
      case "finish":
        says = `Every anchor has been tried: ${count} different ${count === 1 ? "team" : "teams"} add up to zero.`;
        banner = { kind: count > 0 ? "good" : "info", text: `${count} ${count === 1 ? "team" : "teams"}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Sum · teams", text: `${sum ?? "–"} · ${count}` } };
  },
};
