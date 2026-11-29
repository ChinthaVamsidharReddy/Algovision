import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { roleTone } from "./ledger-util";
import { rolesOf } from "./string-util";

/** Cars in a parking row: reverse the first k, reverse the rest, then reverse the whole row, and the row has rotated. */
export const rotateArrayStory: Story = {
  id: "rotate-array",
  look: "car",
  title: "The Parking Row Shuffle",
  emoji: "🚗",
  hook: "A row of cars is parked in a lane, and the first k cars have to move to the back of the row, keeping their order. There is no spare lane to park them in meanwhile. The trick is three reversals: turn the first k cars around, turn the remaining cars around, then turn the whole row around. Reversing needs only two cars swapping places at a time, one from each end, working inward.",
  cast: [
    { emoji: "👧", name: "Left", means: "lo: the car at the near end of the stretch being reversed" },
    { emoji: "👦", name: "Right", means: "hi: the car at the far end" },
    { emoji: "🔁", name: "Reverse", means: "swap the two ends, then move both inward" },
  ],
  moral: "Rotating by k is three reversals: reverse the first k, reverse the rest, reverse everything. It needs no extra array, and every car moves a constant number of times, so O(n) time and O(1) space.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const roles = rolesOf(step);
    const n = step.state.values.length;
    const k = variable(step, "k");
    const lo = variable(step, "lo");
    const hi = variable(step, "hi");
    const cells = step.state.values.map((v, i) => ({ main: String(v), sub: `slot ${i + 1}`, tone: a === "finish" ? ("good" as const) : roleTone(roles.get(i)) }));
    const actors = ["rev-loop", "rev-swap", "rev-move"].includes(a) && lo !== null && hi !== null && lo < n && hi >= 0 && lo >= 0 && hi < n ? [{ id: "l", emoji: "👧", name: "Left", at: lo }, { id: "r", emoji: "👦", name: "Right", at: hi }] : [];
    const asked = typeof trace.input?.k === "number" ? trace.input.k : (k ?? 0);
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `Move the first ${asked} ${asked === 1 ? "car" : "cars"} of ${n} to the back, using only three reversals and no spare lane.`;
        break;
      case "normalize":
        says = `Moving ${asked} places is the same as moving ${k} places (the row repeats every ${n} cars).`;
        inCode = "k = k % n";
        break;
      case "rev-first":
        says = (k ?? 0) > 0 ? `First reversal: turn the first ${k} cars around.` : "Nothing to move in the first part, so this reversal is empty.";
        inCode = "reverse(nums, 0, k - 1)";
        break;
      case "rev-second":
        says = `Second reversal: turn the remaining cars around (slots ${(k ?? 0) + 1} to ${n}).`;
        inCode = "reverse(nums, k, n - 1)";
        break;
      case "rev-all":
        says = "Third reversal: turn the whole row around. Both parts end up in the right order, in the right place.";
        inCode = "reverse(nums, 0, n - 1)";
        break;
      case "rev-loop":
        says = `Left (slot ${(lo ?? 0) + 1}) is before Right (slot ${(hi ?? 0) + 1}), so these two swap.`;
        inCode = "while (lo < hi)";
        break;
      case "rev-swap":
        says = `The two cars at the ends swap places: ${step.state.values[lo ?? 0]} and ${step.state.values[hi ?? 0]}.`;
        inCode = "swap(nums[lo], nums[hi])";
        break;
      case "rev-move":
        says = `Both move one slot inward: Left is at slot ${(lo ?? 0) + 1}, Right at slot ${(hi ?? 0) + 1}.`;
        inCode = "lo++; hi--";
        break;
      case "finish":
        says = `The row is rotated left by ${k}: ${step.state.values.join(", ")}.`;
        banner = { kind: "good", text: `Rotated: ${step.state.values.join(", ")}` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Shift k", text: k === null ? "–" : String(k) } };
  },
};
