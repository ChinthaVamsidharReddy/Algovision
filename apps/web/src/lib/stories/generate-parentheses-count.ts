import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** A row of boxes for bracket tiles: place "(" while there are some left, ")" while more are open, and count every full row. */
export const generateParenthesesCountStory: Story = {
  id: "generate-parentheses-count",
  look: "crate",
  title: "The Bracket Tile Row",
  emoji: "🧱",
  hook: "You have n pairs of brackets as tiles, and a row with room for all 2n of them. Fill the row from left to right. An opening bracket may be placed whenever some are left. A closing bracket may be placed only when there is an open bracket waiting to be closed, otherwise the row would break. Try both choices at every place, one after the other, and every row that gets completely filled is a correctly matched arrangement. Count them.",
  cast: [
    { emoji: "🧑‍🏭", name: "Builder", means: "pos: the place being filled" },
    { emoji: "🔓", name: "Open", means: "open: how many ( have been placed" },
    { emoji: "🔒", name: "Close", means: "close: how many ) have been placed" },
    { emoji: "✅", name: "Complete", means: "done: full valid rows so far" },
  ],
  moral: "Backtracking with two rules: add ( if fewer than n are used, add ) if there are more ( than ). Every completed row is valid, and the number of rows is the Catalan number of n.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const n = typeof trace.input?.n === "number" ? trace.input.n : v.length / 2;
    const roles = rolesOf(step);
    const pos = variable(step, "pos") ?? 0;
    const open = variable(step, "open") ?? 0;
    const close = variable(step, "close") ?? 0;
    const done = variable(step, "done") ?? 0;
    const text = (x: number) => (x === 1 ? "(" : x === 2 ? ")" : "·");
    const cells = v.map((x, k) => ({ main: text(x), sub: `place ${k + 1}`, tone: a === "complete" ? ("good" as const) : toneOf(roles.get(k)) === "plain" && x === 0 ? ("dim" as const) : toneOf(roles.get(k)) }));
    const actors = ["add-open", "add-close"].includes(a) && pos >= 0 && pos < v.length ? [{ id: "b", emoji: "🧑‍🏭", name: "Builder", at: pos }] : [];
    const row = v.map(text).join("");
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} ${n === 1 ? "pair" : "pairs"} of brackets: a row of ${2 * n} places. Count the ways to fill it so every bracket is matched.`;
        break;
      case "add-open":
        says = `Only ${open} of ${n} opening brackets are used, so put "(" at place ${pos + 1}. The row reads ${row}.`;
        inCode = "if (open < n) place('(')";
        break;
      case "add-close":
        says = `${open - close} ${open - close === 1 ? "bracket is" : "brackets are"} still open, so put ")" at place ${pos + 1}. The row reads ${row}.`;
        inCode = "if (close < open) place(')')";
        break;
      case "complete":
        says = `The row ${row} is full and correctly matched. That is arrangement number ${done}.`;
        inCode = "count++";
        break;
      case "finish":
        says = pos === 0 ? `Everything is tried. There are ${done} correct arrangements of ${n} ${n === 1 ? "pair" : "pairs"}.` : `Both choices at place ${pos + 1} are explored, so take that tile back and go one place left. ${done} found so far.`;
        if (pos === 0) banner = { kind: "good", text: `${done} arrangements.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Open · close · done", text: `${open} · ${close} · ${done}` } };
  },
};
