import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf, windowKids } from "./string-util";

/** Jars poured one by one into a bucket until it holds enough, then jars are taken out from the far end while it still holds enough. */
export const smallestSubarraySumStory: Story = {
  id: "smallest-subarray-sum",
  look: "jar",
  title: "The Fewest Jars to Fill the Bucket",
  emoji: "🪣",
  hook: "A row of jars holds different amounts of water, and a bucket must receive at least a target amount. Which shortest run of neighbouring jars has enough water altogether? Pour jars in from the right, one at a time, until the bucket holds enough. Then take away jars from the left end for as long as there is still enough. Each time the bucket is enough, the number of jars used is a candidate, and the smallest candidate is the answer.",
  cast: [
    { emoji: "👧", name: "Right", means: "right: the newest jar poured in" },
    { emoji: "👦", name: "Left", means: "left: the oldest jar still in the bucket" },
    { emoji: "🪣", name: "Bucket", means: "sum: the water poured in so far" },
    { emoji: "🏆", name: "Record", means: "best: the fewest jars that were enough" },
  ],
  moral: "Grow the window on the right until the sum reaches the target, then shrink it from the left while it still does. Each element is added and removed once: O(n).",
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
    const length = variable(step, "length");
    const inFrame = (k: number) => left !== null && right !== null && right >= left && k >= left && k <= right;
    const cells = v.map((x, k) => ({ main: String(x), sub: `jar ${k + 1}`, tone: inFrame(k) ? ("hit" as const) : a === "new-best" && roles.get(k) === "found" ? ("good" as const) : toneOf(roles.get(k)) === "dim" ? ("dim" as const) : ("plain" as const) }));
    const actors = a === "finish" || left === null || right === null ? [] : windowKids(left <= right ? left : null, right, n, ["Oldest", "Newest"]);
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} jars: ${v.join(", ")}. Find the fewest neighbouring jars that hold at least ${target} altogether.`;
        break;
      case "init-left":
        says = "The oldest jar in the bucket is the first one.";
        inCode = "left = 0";
        break;
      case "init-sum":
        says = "The bucket is empty: 0 so far.";
        inCode = "sum = 0";
        break;
      case "init-best":
        says = "A best of 0 means that no run has been big enough yet.";
        inCode = "best = 0";
        break;
      case "expand":
        says = `Bring jar ${(right ?? 0) + 1} into the window next.`;
        inCode = "for (right = 0; right < n; right++)";
        break;
      case "add":
        says = `Pour it in: the jar holds ${v[right ?? 0]}. The bucket now has ${sum}.`;
        inCode = "sum += nums[right]";
        break;
      case "shrink-check":
        says = sum >= target ? `${sum} is at least ${target}: there is enough, so see if fewer jars would do.` : `${sum} is less than ${target}: not enough yet, so bring in more jars.`;
        inCode = "while (sum >= target)";
        break;
      case "measure":
        says = `The jars from ${(left ?? 0) + 1} to ${(right ?? 0) + 1} are enough: that is ${length} ${length === 1 ? "jar" : "jars"}.`;
        inCode = "length = right - left + 1";
        break;
      case "compare":
        says = step.explanation;
        inCode = "if (best == 0 || length < best)";
        break;
      case "new-best":
        says = `Record ${best} ${best === 1 ? "jar" : "jars"} as the new shortest.`;
        inCode = "best = length";
        break;
      case "shrink":
        says = `Take the oldest jar out. The bucket drops to ${sum}, and the oldest jar is now number ${(left ?? 0) + 1}.`;
        inCode = "sum -= nums[left++]";
        break;
      case "finish":
        says = best === 0 ? `No run of jars holds ${target}, so there is no answer: 0.` : `The shortest run that holds at least ${target} has ${best} ${best === 1 ? "jar" : "jars"}.`;
        banner = { kind: best > 0 ? "good" : "info", text: best > 0 ? `Shortest: ${best}.` : "No run is enough." };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Bucket · target · best", text: `${sum} · ${target} · ${best === 0 ? "–" : best}` } };
  },
};
