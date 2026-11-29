import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** Queens in a row of seats: each row of the board gets a queen in some column, and a spot is safe only if no earlier queen can reach it. */
export const nQueensCountStory: Story = {
  id: "n-queens-count",
  look: "person",
  title: "The Queens' Seating Plan",
  emoji: "♛",
  hook: "Put n queens on an n by n chessboard so that none can capture another: no two in the same column or on the same diagonal. Seat one queen in each row, going row by row. For the current row, try the columns from left to right, and a column is allowed only if no earlier queen shares its column or diagonal. If one is allowed, seat the queen and go on to the next row. If every column is blocked, step back, move the previous queen along, and try again. Every time all the rows are filled, that is one arrangement.",
  cast: [
    { emoji: "👸", name: "Queen", means: "the column chosen in each row" },
    { emoji: "🧑‍⚖️", name: "Judge", means: "row: the row being filled" },
    { emoji: "⚔️", name: "Attack", means: "an earlier queen that blocks a column or diagonal" },
  ],
  moral: "Backtracking: place a queen row by row, only where it is safe, and undo the last choice when stuck. Counting the full placements gives the number of solutions; checking safety early cuts off most of the search.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const n = typeof trace.input?.n === "number" ? trace.input.n : v.length;
    const roles = rolesOf(step);
    const row = variable(step, "row") ?? 0;
    const c = variable(step, "c");
    const solutions = variable(step, "solutions") ?? 0;
    const total = variable(step, "total");
    const cells = v.map((x, k) => ({ main: x === 0 ? "–" : `col ${x}`, sub: `row ${k + 1}`, tone: roles.get(k) === "compared" ? ("warn" as const) : toneOf(roles.get(k)) === "plain" && x === 0 ? ("dim" as const) : toneOf(roles.get(k)) }));
    const actors = row >= 0 && row < v.length && !["entry", "solution", "finish"].includes(a) ? [{ id: "j", emoji: "🧑‍⚖️", name: "Judge", at: row }] : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${n} queens on a ${n} × ${n} board, one per row, none attacking another. Count the arrangements.`;
        break;
      case "row":
        says = `Fill row ${row + 1}. Try each column from left to right.`;
        inCode = "for (col = 0; col < n; col++)";
        break;
      case "try":
        says = step.explanation;
        inCode = "if (isSafe(row, col))";
        break;
      case "place":
        says = `Seat a queen in row ${row + 1}, column ${c}.`;
        inCode = "board[row] = col";
        break;
      case "recurse":
        says = `The queen is safe, so go on to fill row ${row + 2}.`;
        inCode = "solve(row + 1)";
        break;
      case "solution":
        says = `Every row has a queen and none can attack another. That is arrangement number ${solutions}.`;
        inCode = "count++";
        break;
      case "remove":
        says = `Take the queen back out of row ${row + 1} and try the next column.`;
        inCode = "board[row] = -1";
        break;
      case "finish":
        says = row === 0 ? `Every column of the first row was tried. There are ${total ?? solutions} ${(total ?? solutions) === 1 ? "arrangement" : "arrangements"} in all.` : `Row ${row + 1} is finished with ${total ?? solutions} ${(total ?? solutions) === 1 ? "arrangement" : "arrangements"} found below. Go back one row.`;
        if (row === 0) banner = { kind: (total ?? solutions) > 0 ? "good" : "info", text: `${total ?? solutions} ${(total ?? solutions) === 1 ? "arrangement" : "arrangements"}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Row · arrangements", text: `${row + 1} · ${total ?? solutions}` } };
  },
};
