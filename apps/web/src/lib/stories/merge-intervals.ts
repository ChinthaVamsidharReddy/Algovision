import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { labelOf, toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** Appointment cards sorted by start time: keep extending the current card while the next one starts before it ends. */
export const mergeIntervalsStory: Story = {
  id: "merge-intervals",
  look: "book",
  title: "The Appointment Cards",
  emoji: "🗓️",
  hook: "A diary holds appointment cards, each with a start and an end time, already sorted by start time. Overlapping appointments are really one long appointment, so they should be merged into a single card. Hold the first card in your hand. Look at the next one: if it starts before your card ends, stretch your card to the later end. If it starts after, there is a gap, so put your card on the finished pile and pick up the next one.",
  cast: [
    { emoji: "🗓️", name: "Current card", means: "start, end: the merged interval being built" },
    { emoji: "🔎", name: "Next card", means: "the interval being compared" },
    { emoji: "📚", name: "Finished pile", means: "merged: intervals that cannot grow any more" },
  ],
  moral: "Sort by start, then sweep once: if the next interval starts at or before the current end, extend the end to the larger of the two; otherwise finish the current one and start a new one. O(n) after sorting.",
  frame(step): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const roles = rolesOf(step);
    const count = v.length / 2;
    const cells = v.map((x, i) => ({ main: String(x), sub: `${i % 2 === 0 ? "start" : "end"} ${Math.floor(i / 2) + 1}`, tone: toneOf(roles.get(i)) }));
    const start = variable(step, "start");
    const end = variable(step, "end");
    const merged = variable(step, "merged") ?? 0;
    const i = variable(step, "i");
    const nextFrom = i !== null ? v[i] : undefined;
    const nextTo = i !== null ? v[i + 1] : undefined;
    const actors = i !== null && ["loop", "overlap", "merge", "flush"].includes(a) && i < v.length ? [{ id: "n", emoji: "🔎", name: "Next card", at: i }] : [];
    const result = step.explanation.match(/Merged result: (.*?)\.?$/)?.[1];
    void labelOf;
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = count === 0 ? "The diary is empty." : `${count} appointment ${count === 1 ? "card" : "cards"}, sorted by start time. Merge the ones that overlap.`;
        break;
      case "empty-check":
        says = count === 0 ? "There are no cards, so there is nothing to merge." : `There ${count === 1 ? "is" : "are"} ${count} ${count === 1 ? "card" : "cards"}, so go on.`;
        inCode = "if (intervals.length == 0) return []";
        break;
      case "init":
        says = `Pick up the first card, ${start} to ${end}, as the one being built.`;
        inCode = "start = first.start; end = first.end";
        break;
      case "loop":
        says = `Look at the next card: ${nextFrom} to ${nextTo}.`;
        inCode = "for each next interval";
        break;
      case "overlap":
        says = nextFrom !== undefined && end !== null && nextFrom > end ? `${nextFrom} is after ${end}: there is a gap, so the next card does not overlap the one in hand.` : `${nextFrom} is not after ${end}, so the next card overlaps the one in hand.`;
        inCode = "if (next.start <= end)";
        break;
      case "merge":
        says = `Stretch the card in hand to the later end. It now runs from ${start} to ${end}.`;
        inCode = "end = max(end, next.end)";
        break;
      case "flush":
        says = `Put the finished card on the pile (${merged} so far) and pick up the next one: ${start} to ${end}.`;
        inCode = "merged.add([start, end]); start = next.start; end = next.end";
        break;
      case "finish":
        says = result ? `The last card goes on the pile too. The merged diary: ${result}.` : step.explanation;
        banner = { kind: "good", text: result ? `Merged: ${result}` : `${merged} merged ${merged === 1 ? "interval" : "intervals"}` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Card in hand · merged so far", text: start === null || end === null ? `– · ${merged}` : `${start}–${end} · ${merged}` } };
  },
};
