import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { switchCells } from "./bit-util";

/** A power of two has exactly one lit lamp, so tapping it off once leaves the board dark. */
export const powerOfTwoCheckStory: Story = {
  id: "power-of-two-check",
  look: "lamp",
  title: "The One Lit Lamp",
  emoji: "💡",
  hook: "Is a number a power of two: 1, 2, 4, 8, 16 and so on? Written as a row of lamps, a power of two has exactly one lamp lit. So tap off the lowest lit lamp with n AND (n - 1). If the whole board goes dark after that single tap, there was only one lit lamp, and the number is a power of two. If something is still lit, it was not.",
  cast: [
    { emoji: "💡", name: "Lit lamp", means: "a 1 bit" },
    { emoji: "🔘", name: "Tap", means: "n & (n - 1): switches off the lowest lit lamp" },
    { emoji: "🌑", name: "Dark board", means: "the result is 0, so there was only one 1 bit" },
  ],
  moral: "n is a power of two exactly when n is positive and n & (n - 1) is 0: one tap clears its only set bit.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const n = variable(step, "n") ?? (typeof trace.input?.n === "number" ? trace.input.n : 0);
    const rest = variable(step, "rest");
    const cells = switchCells(step);
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `Is ${n} a power of two? Look at its lamps: a power of two has only one of them lit.`;
        break;
      case "check-positive":
        says = n > 0 ? `${n} is above zero, so it can be a power of two. Zero and negative numbers never are.` : `${n} is not above zero, so it cannot be a power of two.`;
        inCode = "if (n <= 0) return false";
        break;
      case "clear":
        says = `Tap off the lowest lit lamp: ${n} AND ${n - 1} = ${rest}.`;
        inCode = "rest = n & (n - 1)";
        break;
      case "finish":
        says = rest === 0 ? `The board is dark after one tap, so ${n} had a single lit lamp: it is a power of two.` : `Something is still lit after the tap (${rest}), so ${n} had more than one lit lamp: it is not a power of two.`;
        banner = rest === 0 ? { kind: "good", text: `${n} is a power of two.` } : { kind: "bad", text: `${n} is not a power of two.` };
        break;
    }
    if (a === "finish" && n <= 0) {
      says = `${n} is not above zero, so it is not a power of two.`;
      banner = { kind: "bad", text: `${n} is not a power of two.` };
    }
    return { cells, actors: [], says, inCode, banner, board: { label: "n AND (n - 1)", text: rest === null ? "–" : String(rest) } };
  },
};
