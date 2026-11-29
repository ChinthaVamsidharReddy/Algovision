import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { toneOf } from "./extra-util";
import { rolesOf } from "./string-util";

/** Classes sorted by end time: always pick the next class that starts after the last picked one ended. */
export const activitySelectionStory: Story = {
  id: "activity-selection",
  look: "book",
  title: "The Busy Student's Timetable",
  emoji: "📚",
  hook: "A student wants to attend as many classes as possible in one room, but two classes cannot overlap. The classes are listed by end time, earliest finishing first. Take the first one. After that, look at each class in turn: if it starts after the last class you chose has ended, attend it, otherwise skip it. Choosing the class that finishes earliest leaves the most room for the ones that follow.",
  cast: [
    { emoji: "🎒", name: "Student", means: "i: the class being considered" },
    { emoji: "⏰", name: "Last end", means: "lastEnd: when the last chosen class finished" },
    { emoji: "✅", name: "Chosen", means: "count: classes picked so far" },
  ],
  moral: "Greedy by earliest end time: take every activity that starts after the last chosen one ends. Finishing early never hurts, so the choice is safe, and one pass over the sorted list is enough.",
  frame(step): StoryFrame {
    const a = anchorOf(step);
    const v = step.state.values;
    const roles = rolesOf(step);
    const cells = v.map((x, i) => ({ main: String(x), sub: `${i % 2 === 0 ? "starts" : "ends"} ${Math.floor(i / 2) + 1}`, tone: toneOf(roles.get(i)) }));
    const count = variable(step, "count") ?? 0;
    const lastEnd = variable(step, "lastEnd");
    const i = variable(step, "i");
    const start = variable(step, "start");
    const end = variable(step, "end");
    const actors = i !== null && ["loop", "check", "select"].includes(a) && i < v.length ? [{ id: "s", emoji: "🎒", name: "Student", at: i }] : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `${v.length / 2} classes, listed by end time. Attend as many as possible without any two overlapping.`;
        break;
      case "init":
        says = "Nothing chosen yet, so the last end time is before everything.";
        inCode = "count = 0; lastEnd = -1";
        break;
      case "loop":
        says = `Consider the class from ${start} to ${end}.`;
        inCode = "for each activity (start, end)";
        break;
      case "check":
        says = start !== null && lastEnd !== null && start >= lastEnd && step.highlights.some((h) => h.label === "skip") === false ? `It starts at ${start}, which is not before ${lastEnd}, the end of the last chosen class. It fits.` : `It starts at ${start}, before the last chosen class ends at ${lastEnd}. It overlaps, so skip it.`;
        inCode = "if (start >= lastEnd)";
        break;
      case "select":
        says = `Attend it. That is ${count} ${count === 1 ? "class" : "classes"} so far, and the last end time is now ${lastEnd}.`;
        inCode = "count++; lastEnd = end";
        break;
      case "finish":
        says = `${count} ${count === 1 ? "class" : "classes"} can be attended without any overlap.`;
        banner = { kind: "good", text: `${count} classes chosen.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Chosen · last end", text: `${count} · ${lastEnd !== null && lastEnd >= 0 ? lastEnd : "–"}` } };
  },
};
