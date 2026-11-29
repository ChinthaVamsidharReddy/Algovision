import type { ExecutionStep } from "@algovision/trace-schema";
import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf, windowKids } from "./string-util";

/** The water that each building holds back so far: the rain recorded at the steps up to now. */
function waterSoFar(step: { index: number }, trace: { steps: readonly ExecutionStep<"array">[] }, n: number): number[] {
  const w = new Array<number>(n).fill(0);
  for (const s of trace.steps) {
    if (s.index > step.index) break;
    for (const h of s.highlights) {
      if (h.role === "created" && h.target.kind === "index" && h.label && /^\+\d+$/.test(h.label)) w[h.target.index] = Number(h.label.slice(1));
    }
  }
  return w;
}

/** Buildings of different heights stand in a row; after rain, each gap fills up to the lower of the tallest building on its left and on its right. */
export const trappingRainWaterStory: Story = {
  id: "trapping-rain-water",
  look: "building",
  title: "Rain Between the Buildings",
  emoji: "🌧️",
  hook: "A street of buildings of different heights stands in a row. After a heavy rain, water collects in the gaps between them. How much stays? Above each building the water can rise only up to the lower of the two tallest buildings on either side of it. Two watchers walk inward from the two ends. Each remembers the tallest building seen from their side, and whichever side is lower is safe to settle, because the other side already has a taller wall.",
  cast: [
    { emoji: "👦", name: "Left watcher", means: "left: walking in from the left end" },
    { emoji: "👧", name: "Right watcher", means: "right: walking in from the right end" },
    { emoji: "🏢", name: "Tallest so far", means: "leftMax / rightMax: the tallest building seen from each side" },
    { emoji: "💧", name: "Rain", means: "water: units trapped so far" },
  ],
  moral: "The water above a building is the lower of its two tallest neighbours (left and right) minus its own height. Two pointers moving inward settle the lower side first, so it is done in one pass: O(n) time, O(1) space.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const h = step.state.values;
    const n = h.length;
    const left = variable(step, "left");
    const right = variable(step, "right");
    const lm = variable(step, "leftMax") ?? 0;
    const rm = variable(step, "rightMax") ?? 0;
    const water = variable(step, "water") ?? 0;
    const roles = rolesOf(step);
    const w = waterSoFar(step, trace, n);
    const cells = h.map((v, i) => ({ main: String(v), sub: w[i]! > 0 ? `+${w[i]} water` : `wall ${i + 1}`, tone: toneOf(roles.get(i)), extra: w[i]! > 0 ? w[i] : undefined }));
    const actors = a === "finish" ? [] : windowKids(left, right, n, ["Left watcher", "Right watcher"]);
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = n < 3 ? `${n} ${n === 1 ? "building" : "buildings"}: too few to hold any water.` : `${n} buildings in a row. How much rain stays between them? Two watchers walk in from both ends.`;
        break;
      case "init":
        says = "The watchers stand at the two ends. Neither has seen a taller building yet, so both tallest-so-far values start at 0.";
        inCode = "left = 0; right = n - 1; leftMax = rightMax = 0";
        break;
      case "loop":
        says = `The watchers have not met yet (Left at building ${(left ?? 0) + 1}, Right at building ${(right ?? 0) + 1}), so keep going.`;
        inCode = "while (left < right)";
        break;
      case "compare":
        says = `Compare the two buildings they stand at: ${h[left ?? 0]} on the left and ${h[right ?? 0]} on the right. The lower side can be settled now.`;
        inCode = "if (height[left] < height[right])";
        break;
      case "left-side":
        says = `The left building is ${h[left ?? 0]}. Tallest on the left so far is ${lm}. The rain total is ${water}.`;
        inCode = "water += leftMax - height[left]";
        break;
      case "right-side":
        says = `The right building is ${h[right ?? 0]}. Tallest on the right so far is ${rm}. The rain total is ${water}.`;
        inCode = "water += rightMax - height[right]";
        break;
      case "finish":
        says = `The watchers have met, so every building is settled. ${water} ${water === 1 ? "unit" : "units"} of rain water stay trapped.`;
        banner = { kind: "good", text: `${water} units of water trapped.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Tallest left · right · water", text: `${lm} · ${rm} · ${water}` } };
  },
};
