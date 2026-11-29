import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** Stepping crates across a river: each crate says how far you may jump; take a new jump only when the current round of reach is used up. */
export const minJumpsToEndStory: Story = {
  id: "min-jumps-to-end",
  look: "crate",
  title: "The Frog on the Crates",
  emoji: "🐸",
  hook: "A frog stands on the first of a row of floating crates. Each crate has a number: the farthest the frog may jump from it. What is the fewest jumps to reach the last crate? Think in rounds. One jump lets the frog land anywhere up to some end of the round. While the frog scans the crates in that range, it notes the farthest any of them could reach. When it passes the end of the round, it must take another jump, and the next round reaches as far as the best crate it saw.",
  cast: [
    { emoji: "🐸", name: "Frog", means: "i: the crate being looked at" },
    { emoji: "🏁", name: "Round end", means: "curEnd: how far the current jump reaches" },
    { emoji: "🔭", name: "Farthest", means: "farthest: the best reach seen so far" },
  ],
  moral: "A greedy sweep: track the farthest reach seen so far, and take a new jump only when you reach the end of the current jump's range. Each crate is visited once, so O(n).",
  frame(step): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const n = v.length;
    const roles = rolesOf(step);
    const i = variable(step, "i");
    const jumps = variable(step, "jumps") ?? 0;
    const curEnd = variable(step, "curEnd");
    const far = variable(step, "farthest");
    const cells = v.map((x, k) => ({ main: String(x), sub: `crate ${k + 1}`, tone: a === "finish" ? ("good" as const) : toneOf(roles.get(k)) === "plain" && curEnd !== null && k <= curEnd ? ("dim" as const) : toneOf(roles.get(k)) }));
    const actors = i !== null && i >= 0 && i < n && !["entry", "single", "finish", "unreachable"].includes(a) ? [{ id: "f", emoji: "🐸", name: "Frog", at: i }] : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} crates in a row, each showing how far the frog may jump from it. Find the fewest jumps to the last crate.`;
        break;
      case "single":
        says = n <= 1 ? "The frog is already on the last crate, so no jumps are needed." : `There are ${n} crates, so at least one jump is needed.`;
        inCode = "if (n <= 1) return 0";
        break;
      case "init":
        says = "No jumps yet. The first round reaches only crate 1, and the farthest seen is crate 1.";
        inCode = "jumps = 0; curEnd = 0; farthest = 0";
        break;
      case "loop":
        says = `The frog looks at crate ${(i ?? 0) + 1}.`;
        inCode = "for (i = 0; i < n - 1; i++)";
        break;
      case "extend":
        says = `From crate ${(i ?? 0) + 1} the frog could reach crate ${(far ?? 0) + 1}. The farthest seen so far is crate ${(far ?? 0) + 1}.`;
        inCode = "farthest = max(farthest, i + nums[i])";
        break;
      case "boundary":
        says = i !== null && curEnd !== null && i === curEnd ? `Crate ${(i ?? 0) + 1} is the end of the current round, so another jump has to be taken.` : `Crate ${(i ?? 0) + 1} is still inside the current round (it ends at crate ${(curEnd ?? 0) + 1}). No new jump yet.`;
        inCode = "if (i == curEnd)";
        break;
      case "jump":
        says = `Take jump number ${jumps}. The next round reaches up to crate ${(curEnd ?? 0) + 1}.`;
        inCode = "jumps++; curEnd = farthest";
        break;
      case "unreachable":
        says = "The sweep ended without any round reaching the last crate: the frog is stuck and cannot get across.";
        banner = { kind: "bad", text: "Cannot reach the end: -1" };
        break;
      case "finish":
        says = `The last crate is within reach after ${jumps} ${jumps === 1 ? "jump" : "jumps"}.`;
        banner = { kind: "good", text: `${jumps} ${jumps === 1 ? "jump" : "jumps"}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Jumps · round end · farthest", text: `${jumps} · ${curEnd === null ? "–" : curEnd + 1} · ${far === null ? "–" : far + 1}` } };
  },
};
