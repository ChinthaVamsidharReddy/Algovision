import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { clearedPlace, switchCells } from "./bit-util";

/** A row of light switches: each tap of n AND (n - 1) switches off the lowest lit lamp, so the number of taps is the number of lit lamps. */
export const countSetBitsKernighanStory: Story = {
  id: "count-set-bits-kernighan",
  look: "lamp",
  title: "The Switchboard",
  emoji: "💡",
  hook: "A number is stored as a row of lamps: a lit lamp is a 1 and a dark one is a 0, and each lamp is worth a power of two. To count the lit lamps you could walk along the whole row. There is a quicker trick: one special tap, n AND (n - 1), switches off the lowest lit lamp and nothing else that matters. Tap until the whole board is dark and count the taps. You only ever spend a tap on a lamp that is really lit.",
  cast: [
    { emoji: "🧑‍🔧", name: "Electrician", means: "the loop tapping the board" },
    { emoji: "💡", name: "Lit lamp", means: "a 1 bit" },
    { emoji: "🔘", name: "Tap", means: "n = n & (n - 1): clears the lowest 1 bit" },
    { emoji: "🔢", name: "Counter", means: "count: how many taps so far" },
  ],
  moral: "n & (n - 1) clears exactly the lowest set bit, so looping until n is 0 counts the set bits in as many steps as there are set bits, not as many as there are bits.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const n = variable(step, "n") ?? (typeof trace.input?.n === "number" ? trace.input.n : 0);
    const count = variable(step, "count") ?? 0;
    const place = clearedPlace(step);
    const cells = switchCells(step);
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `The board shows ${n} in lamps. Count the lit ones by tapping off the lowest lit lamp, again and again, until the board is dark.`;
        break;
      case "init":
        says = "No taps yet, so the counter starts at 0.";
        inCode = "count = 0";
        break;
      case "loop":
        says = n > 0 ? `The number is ${n}, not 0, so at least one lamp is still lit. Tap again.` : "Every lamp is dark.";
        inCode = "while (n != 0)";
        break;
      case "clear":
        says = `Tap: the lowest lit lamp (the ${place !== null ? `2^${place}` : "lowest"} place) goes dark. The number is now ${n} and the counter reads ${count}.`;
        inCode = "n = n & (n - 1); count++";
        break;
      case "finish":
        says = `The board is dark after ${count} ${count === 1 ? "tap" : "taps"}, so ${trace.input?.n ?? n} has ${count} lit ${count === 1 ? "lamp" : "lamps"} (set bits).`;
        banner = { kind: "good", text: `${count} set ${count === 1 ? "bit" : "bits"}.` };
        break;
    }
    return { cells, actors: [], says, inCode, banner, board: { label: "Taps so far", text: String(count) } };
  },
};
