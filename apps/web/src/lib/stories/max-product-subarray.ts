import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** Coin stacks with signs: a run's product can swing from smallest to biggest when a negative arrives, so keep both extremes. */
export const maxProductSubarrayStory: Story = {
  id: "max-product-subarray",
  look: "coin",
  title: "The Swinging Multiplier",
  emoji: "✖️",
  hook: "A row of numbers, some negative. Which run of neighbouring numbers has the biggest product? Unlike adding, multiplying has a twist: a negative number flips the biggest product into the smallest, and the smallest into the biggest. So the walker keeps two notes while moving along: the biggest product of a run that ends here, and the smallest. A new number either starts a fresh run, or extends the biggest or the smallest run before it, and the best of all those goes in the record.",
  cast: [
    { emoji: "🚶", name: "Walker", means: "i: the number being added to the runs" },
    { emoji: "📈", name: "Biggest", means: "hi: the biggest product of a run ending here" },
    { emoji: "📉", name: "Smallest", means: "lo: the smallest (most negative) product of a run ending here" },
    { emoji: "🏆", name: "Record", means: "best: the biggest product seen anywhere" },
  ],
  moral: "Track both the maximum and the minimum product ending at each position, because a negative number can turn the minimum into the new maximum. One pass, O(n).",
  frame(step): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const n = v.length;
    const roles = rolesOf(step);
    const i = variable(step, "i");
    const hi = variable(step, "hi");
    const lo = variable(step, "lo");
    const best = variable(step, "best");
    const cells = v.map((x, k) => ({ main: String(x), sub: `number ${k + 1}`, tone: a === "finish" ? ("plain" as const) : toneOf(roles.get(k)) }));
    const actors = i !== null && i >= 0 && i < n && a !== "finish" ? [{ id: "w", emoji: "🚶", name: "Walker", at: i }] : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} numbers: ${v.join(", ")}. Find the biggest product of a run of neighbours.`;
        break;
      case "init":
        says = `Start with the first number, ${v[0]}, as the biggest, the smallest and the best product.`;
        inCode = "hi = lo = best = nums[0]";
        break;
      case "loop":
        says = `Now look at the next number in the row, which is ${v[i ?? 0]}.`;
        inCode = "for (i = 1; i < n; i++)";
        break;
      case "update":
        says = `Runs ending here: start fresh (${v[i ?? 0]}), or extend the old biggest or smallest. The biggest is now ${hi} and the smallest ${lo}.`;
        inCode = "hi = max(x, x * hi, x * lo); lo = min(x, x * hi, x * lo)";
        break;
      case "best":
        says = step.highlights.some((h) => h.label === "best") && best !== null ? `${best} is the best product so far.` : step.explanation;
        inCode = "best = max(best, hi)";
        break;
      case "finish":
        says = `The biggest product of a run is ${best}.`;
        banner = { kind: "good", text: `Best product: ${best}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Biggest · smallest · best", text: `${hi ?? "–"} · ${lo ?? "–"} · ${best ?? "–"}` } };
  },
};
