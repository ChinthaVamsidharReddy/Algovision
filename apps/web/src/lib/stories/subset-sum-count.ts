import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** A purse of coins: for each coin choose "take it" or "leave it" and count the ways that add up to the price. */
export const subsetSumCountStory: Story = {
  id: "subset-sum-count",
  look: "coin",
  title: "Paying the Exact Price",
  emoji: "👛",
  hook: "A purse holds coins of different values and the shopkeeper wants exactly one price. In how many different ways can you pick some of the coins to add up to it? Go coin by coin and make a choice: take it, or leave it. Follow every choice all the way down. If the total hits the price after the last coin, that is one way. If the total already passes the price, stop: no choice below can bring it back down.",
  cast: [
    { emoji: "🧑‍💼", name: "Shopper", means: "i: the coin being decided" },
    { emoji: "👛", name: "Purse", means: "the coins chosen so far (their sum is sum)" },
    { emoji: "🏷️", name: "Price", means: "target: the exact total wanted" },
  ],
  moral: "For each element choose include or exclude and recurse; count a branch when the sum equals the target, and prune a branch once the sum is too big. The count is the number of matching subsets.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const n = v.length;
    const roles = rolesOf(step);
    const i = variable(step, "i");
    const sum = variable(step, "sum") ?? 0;
    const target = variable(step, "target") ?? (typeof trace.input?.target === "number" ? trace.input.target : 0);
    const found = variable(step, "found") ?? 0;
    const cells = v.map((x, k) => ({ main: String(x), sub: `coin ${k + 1}`, tone: toneOf(roles.get(k)) }));
    const actors = i !== null && i >= 0 && i < n && ["include", "exclude", "finish"].includes(a) ? [{ id: "s", emoji: "🧑‍💼", name: "Shopper", at: i }] : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} coins: ${v.join(", ")}. In how many ways can some of them add up to exactly ${target}?`;
        break;
      case "include":
        says = `Take coin ${(i ?? 0) + 1}, worth ${v[i ?? 0]}. The total in hand becomes ${sum + (v[i ?? 0] ?? 0)}.`;
        inCode = "count(i + 1, sum + nums[i])";
        break;
      case "exclude":
        says = `Back at coin ${(i ?? 0) + 1} with ${sum} in hand: now try leaving it out.`;
        inCode = "count(i + 1, sum)";
        break;
      case "prune":
        says = `${sum} is already more than the price ${target}, and coins are never negative, so no choice from here can work. Stop this branch.`;
        inCode = "if (sum > target) return 0";
        break;
      case "base-case":
        says = sum === target ? `All the coins are decided and the total is exactly ${target}: one more way!` : `All the coins are decided but the total is ${sum}, not ${target}. No way here.`;
        inCode = "if (i == n) return sum == target ? 1 : 0";
        break;
      case "finish":
        says = `Both choices for coin ${(i ?? 0) + 1} are done. ${found} ${found === 1 ? "way" : "ways"} found from here.`;
        if (i === 0) banner = { kind: found > 0 ? "good" : "info", text: `${found} ${found === 1 ? "way" : "ways"} to pay ${target}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "In hand · price · ways", text: `${sum} · ${target} · ${found}` } };
  },
};
