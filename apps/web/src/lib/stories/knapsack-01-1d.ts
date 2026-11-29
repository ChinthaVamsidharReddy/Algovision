import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** A bag with a weight limit: for every spare capacity keep the best value found, and go through capacities from high to low so each item is used only once. */
export const knapsack01Story: Story = {
  id: "knapsack-01-1d",
  look: "coin",
  title: "Packing the Travel Bag",
  emoji: "🎒",
  hook: "A traveller can carry only so much weight, and every item has a weight and a value, and only one of each. Which items give the most value without overloading the bag? Keep a row of bags, one for every possible capacity from 0 up to the limit, each remembering the best value it can hold. Take the items one at a time. For each, go through the capacities from the biggest to the smallest: is it better to leave the item out, or to take it and add its value to the best bag that has room left for its weight? Going from high to low makes sure one item is never packed twice.",
  cast: [
    { emoji: "🧳", name: "Packer", means: "c: the capacity being updated" },
    { emoji: "🎒", name: "Bag row", means: "dp[c]: the best value with capacity c" },
    { emoji: "⚖️", name: "Weight check", means: "c - weight: the bag that is left after taking the item" },
  ],
  moral: "dp[c] = max(dp[c], dp[c - weight] + value), with capacity going from high to low so every item counts once. The answer is dp[capacity] in O(n × capacity) time and O(capacity) space.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const roles = rolesOf(step);
    const weight = variable(step, "weight");
    const value = variable(step, "value");
    const c = variable(step, "c");
    const result = variable(step, "result");
    const capacity = variable(step, "capacity") ?? (typeof trace.input?.capacity === "number" ? trace.input.capacity : v.length - 1);
    const cells = v.map((x, k) => ({ main: String(x), sub: `room ${k}`, tone: toneOf(roles.get(k)) }));
    const actors = ["inner-loop", "check", "fill"].includes(a) && c !== null && c >= 0 && c < v.length ? [{ id: "p", emoji: "🧳", name: "Packer", at: c }] : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `A bag that holds ${capacity} units of weight. Pack the items for the most value, each item at most once.`;
        break;
      case "init-table":
        says = "With no items yet, every bag, whatever its room, holds value 0.";
        inCode = "dp = new int[capacity + 1]";
        break;
      case "loop":
        says = `Now think about the next item: weight ${weight}, value ${value}.`;
        inCode = "for each item (weight, value)";
        break;
      case "inner-loop":
        says = `Bag with room ${c}: leave the item out (value ${v[c ?? 0]}) or take it and add ${value} to the bag with room ${(c ?? 0) - (weight ?? 0)}. Going from the biggest room down keeps the item single.`;
        inCode = "for (c = capacity; c >= weight; c--)";
        break;
      case "check":
        says = step.explanation;
        inCode = "if (dp[c - weight] + value > dp[c])";
        break;
      case "fill":
        says = `The bag with room ${c} now holds ${result}.`;
        inCode = "dp[c] = dp[c - weight] + value";
        break;
      case "finish":
        says = `All items are considered. The best value with room ${capacity} is ${result}.`;
        banner = { kind: "good", text: `Best value: ${result}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Item weight · value", text: weight === null || value === null ? "–" : `${weight} · ${value}` } };
  },
};
