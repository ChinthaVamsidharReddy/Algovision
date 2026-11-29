import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** A strip of lamps, one for each total: a lit lamp means "this total can be made from the coins so far". */
export const subsetSumDpStory: Story = {
  id: "subset-sum-dp",
  look: "lamp",
  title: "The Lamps of Possible Totals",
  emoji: "💡",
  hook: "Can some of the numbers add up to exactly the target? Put a lamp on every total from 0 up to the target. The lamp for 0 is lit from the start (take nothing). Then bring in the numbers one at a time. A new number v lights the lamp for s if the lamp for s minus v was already lit, since adding v to that total gives s. Check the totals from the biggest down, so that each number is used only once. At the end, if the target's lamp is lit, the answer is yes.",
  cast: [
    { emoji: "🧑‍🔧", name: "Electrician", means: "s: the total whose lamp is being checked" },
    { emoji: "💡", name: "Lamp", means: "dp[s]: lit if the total s can be made" },
    { emoji: "🎯", name: "Target", means: "the total we want" },
  ],
  moral: "dp[s] |= dp[s - v] for each number v, with s going from the target down to v so a number is used at most once. The target's lamp is the answer.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const roles = rolesOf(step);
    const s = variable(step, "s");
    const num = variable(step, "v");
    const target = variable(step, "target") ?? (typeof trace.input?.target === "number" ? trace.input.target : v.length - 1);
    const reach = variable(step, "reachable");
    const cells = v.map((x, k) => ({ main: String(x), sub: `total ${k}`, tone: a === "finish" ? (k === target ? (x === 1 ? ("good" as const) : ("warn" as const)) : ("plain" as const)) : roles.get(k) === "compared" || roles.get(k) === "created" ? toneOf(roles.get(k)) : x === 1 ? ("plain" as const) : ("dim" as const) }));
    const actors = a === "fill" && s !== null && s >= 0 && s < v.length ? [{ id: "e", emoji: "🧑‍🔧", name: "Electrician", at: s }] : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `Can some of ${(trace.input?.values as number[] | undefined)?.join(", ") ?? "the numbers"} add up to exactly ${target}? One lamp for each total, 0 to ${target}.`;
        break;
      case "init":
        says = "The lamp for 0 is lit: taking nothing makes a total of 0. All the others are dark.";
        inCode = "dp[0] = true";
        break;
      case "item-loop":
        says = `Bring in the number ${num}. Check the totals from high to low so it is used at most once.`;
        inCode = "for each number v";
        break;
      case "fill":
        says = step.explanation;
        inCode = "dp[s] = dp[s] || dp[s - v]";
        break;
      case "finish":
        says = reach === 1 ? `The lamp for ${target} is lit: some of the numbers add up to exactly ${target}.` : `The lamp for ${target} is dark: no mix of the numbers makes exactly ${target}.`;
        banner = reach === 1 ? { kind: "good", text: `${target} can be made.` } : { kind: "bad", text: `${target} cannot be made.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Current number", text: num === null ? "–" : String(num) } };
  },
};
