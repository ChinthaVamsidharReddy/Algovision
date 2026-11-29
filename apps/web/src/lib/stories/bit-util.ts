import type { ExecutionStep } from "@algovision/trace-schema";
import { roleTone } from "./ledger-util";
import { rolesOf } from "./string-util";
import type { StoryCell } from "./types";

type Step = ExecutionStep<"array">;

/** A number written in binary as a row of switches: the left one is the biggest place. `sub` names the place value. */
export function switchCells(step: Step): StoryCell[] {
  const roles = rolesOf(step);
  const n = step.state.values.length;
  return step.state.values.map((v, i) => ({ main: String(v), sub: String(2 ** (n - 1 - i)), tone: roleTone(roles.get(i)) }));
}
/** The place (counted from the right, starting at 0) that a highlight with this label marks, if any. */
export function clearedPlace(step: Step): number | null {
  const h = step.highlights.find((x) => x.label === "cleared" && x.target.kind === "index");
  return h && h.target.kind === "index" ? step.state.values.length - 1 - h.target.index : null;
}
