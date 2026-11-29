import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** A delivery van on a city grid that may only drive right or down: the number of routes to a junction is the routes from above plus the routes from the left. */
export const uniquePathsStory: Story = {
  id: "unique-paths",
  look: "jar",
  title: "The One-Way Delivery Routes",
  emoji: "🚚",
  hook: "A delivery van starts at the top-left corner of a city grid and must reach the bottom-right corner, driving only right or down. How many different routes are there? Every junction can be reached from the junction above it or the one to its left, so its number of routes is just those two numbers added. The first row and first column have exactly one route each. Only one row of numbers needs to be remembered at a time: each new row overwrites the old one, left to right.",
  cast: [
    { emoji: "🚚", name: "Van", means: "j: the junction being worked out" },
    { emoji: "⬅️", name: "From the left", means: "the routes arriving from the junction to the left" },
    { emoji: "⬆️", name: "From above", means: "the routes arriving from the junction above (the old value)" },
  ],
  moral: "paths[i][j] = paths[i - 1][j] + paths[i][j - 1]. Keeping a single row is enough: dp[j] += dp[j - 1], and the last cell is the answer in O(rows × cols) time and O(cols) space.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const roles = rolesOf(step);
    const rows = variable(step, "rows") ?? (typeof trace.input?.rows === "number" ? trace.input.rows : 0);
    const cols = variable(step, "cols") ?? (typeof trace.input?.cols === "number" ? trace.input.cols : v.length);
    const i = variable(step, "i");
    const j = variable(step, "j");
    const routes = variable(step, "routes");
    const cells = v.map((x, k) => ({ main: String(x), sub: `column ${k + 1}`, tone: a === "finish" ? (k === v.length - 1 ? ("good" as const) : ("plain" as const)) : toneOf(roles.get(k)) }));
    const actors = a === "fill" && j !== null && j >= 0 && j < v.length ? [{ id: "v", emoji: "🚚", name: "Van", at: j }] : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `A grid of ${rows} rows and ${cols} columns. The van drives from the top-left to the bottom-right, only right or down. How many routes?`;
        break;
      case "init":
        says = "In the top row there is exactly one route to every junction: straight along the top.";
        inCode = "dp = [1, 1, ..., 1]";
        break;
      case "row":
        says = `Move down to row ${(i ?? 0) + 1}. The first junction stays at 1: there is only one way straight down the left edge.`;
        inCode = "for (i = 1; i < rows; i++)";
        break;
      case "fill":
        says = step.explanation;
        inCode = "dp[j] += dp[j - 1]";
        break;
      case "finish":
        says = `There are ${routes} routes to the bottom-right corner.`;
        banner = { kind: "good", text: `${routes} routes.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Row · routes in last junction", text: `${i === null ? 1 : i + 1} · ${v[v.length - 1] ?? "–"}` } };
  },
};
