import type { ExecutionStep } from "@algovision/trace-schema";
import { rolesOf } from "./string-util";
import type { StoryCell, Tone } from "./types";

type Step = ExecutionStep<"array">;

/** Like the usual role colours, but a window (a stretch being measured) and a finished table cell also stand out. */
export function toneOf(role: string | undefined): Tone {
  switch (role) {
    case "active":
    case "window":
      return "hit";
    case "compared":
    case "swapped":
      return "warn";
    case "created":
    case "found":
    case "sorted":
      return "good";
    case "visited":
      return "dim";
    default:
      return "plain";
  }
}
/** One cell per array position, coloured by its role; `sub` names the cell. */
export function plainCells(step: Step, sub: (i: number) => string): StoryCell[] {
  const roles = rolesOf(step);
  return step.state.values.map((v, i) => ({ main: String(v), sub: sub(i), tone: toneOf(roles.get(i)) }));
}
/** The labelled highlight on a cell, such as "start" or "+3". */
export function labelOf(step: Step, index: number): string | undefined {
  return step.highlights.find((h) => h.target.kind === "index" && h.target.index === index && h.label)?.label;
}
/** A pair array (start, end, start, end ...) read as intervals. */
export function pairs(values: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < values.length; i += 2) out.push([values[i]!, values[i + 1]!]);
  return out;
}
