import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** Houses stand in a ring, so the first and last are neighbours: solve two straight streets (without the last, without the first) and take the better. */
export const houseRobberCircularStory: Story = {
  id: "house-robber-circular",
  look: "building",
  title: "The Round Housing Colony",
  emoji: "🏘️",
  hook: "A volunteer collects donations in a round colony where the houses form a ring. Neighbours talk, so no two neighbouring houses may both be asked, and in a ring the first and the last house are neighbours too. The trick is to cut the ring open in two ways: once leaving out the last house, once leaving out the first. Each is an ordinary straight street, solved by deciding at every house between knocking here (this gift plus the best from two houses back) and skipping. The better of the two streets is the answer.",
  cast: [
    { emoji: "🙋", name: "Volunteer", means: "i: the house being decided" },
    { emoji: "🚧", name: "Street", means: "lo to hi: the houses of the straight street being solved" },
    { emoji: "💰", name: "Best", means: "best: the most collected so far on this street" },
  ],
  moral: "A circle can be solved as two lines: either the first house is out or the last one is. Run the straight-street solution on both and take the maximum.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const n = v.length;
    const roles = rolesOf(step);
    const lo = variable(step, "lo");
    const hi = variable(step, "hi");
    const i = variable(step, "i");
    const take = variable(step, "take");
    const skip = variable(step, "skip");
    const best = variable(step, "best");
    const first = variable(step, "a");
    const second = variable(step, "b");
    const inStreet = (k: number) => lo === null || hi === null || (k >= lo && k <= hi);
    const cells = v.map((x, k) => ({ main: String(x), sub: `house ${k + 1}`, tone: !inStreet(k) ? ("dim" as const) : roles.get(k) === "pointer" ? ("plain" as const) : toneOf(roles.get(k)) }));
    const actors = a === "pick" && i !== null && i >= 0 && i < n ? [{ id: "v", emoji: "🙋", name: "Volunteer", at: i }] : [];
    void trace;
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} ${n === 1 ? "house" : "houses"} in a ring: gifts ${v.join(", ")}. No two neighbours (and the first and last are neighbours) may both be asked.`;
        break;
      case "single":
        says = n === 1 ? "A ring of one house: just ask it." : `There are ${n} houses, so the ring matters. Solve two straight streets and take the better.`;
        inCode = "if (n == 1) return nums[0]";
        if (n <= 1) banner = { kind: n === 1 ? "good" : "info", text: n === 1 ? `Most collected: ${v[0]}.` : "Nothing to collect: 0." };
        break;
      case "rob-first":
        says = `First street: leave out the last house. The street is houses ${(lo ?? 0) + 1} to ${(hi ?? 0) + 1}.`;
        inCode = "a = robLine(nums, 0, n - 2)";
        break;
      case "rob-second":
        says = `Second street: leave out the first house. The street is houses ${(lo ?? 0) + 1} to ${(hi ?? 0) + 1}.`;
        inCode = "b = robLine(nums, 1, n - 1)";
        break;
      case "pick":
        says = `House ${(i ?? 0) + 1} (gift ${v[i ?? 0]}): knocking gives ${take}, skipping keeps ${skip}. The best so far on this street is ${best}.`;
        inCode = "best = max(take, skip)";
        break;
      case "finish":
        says = `The two streets give ${first} and ${second}. The better one, ${best}, is the most the volunteer can collect.`;
        banner = { kind: "good", text: `Most collected: ${best}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Knock · skip · best", text: take === null || skip === null ? `– · – · ${best ?? "–"}` : `${take} · ${skip} · ${best ?? "–"}` } };
  },
};
