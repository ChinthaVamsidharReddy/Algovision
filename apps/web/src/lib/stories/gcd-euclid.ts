import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { roleTone } from "./ledger-util";
import { rolesOf } from "./string-util";

/** Two jars of water: keep pouring the big one down by whole jars of the small one; whatever is left over replaces the big jar. */
export const gcdEuclidStory: Story = {
  id: "gcd-euclid",
  look: "jar",
  title: "The Two Measuring Jars",
  emoji: "🫙",
  hook: "You have two jars holding a and b measures of water, and you want the biggest measuring cup that fills both exactly. Euclid's trick: scoop the small jar out of the big one as many whole times as you can. What is left over is smaller than the small jar, and the two jars still share exactly the same cups as before. Put the small jar in the big one's place, the leftover in the small one's, and repeat. When the small jar is empty, the big one is the answer.",
  cast: [
    { emoji: "🫙", name: "Big jar", means: "a" },
    { emoji: "🥛", name: "Small jar", means: "b" },
    { emoji: "💧", name: "Leftover", means: "r = a mod b" },
    { emoji: "🥄", name: "Biggest cup", means: "the gcd, a when b reaches 0" },
  ],
  moral: "gcd(a, b) = gcd(b, a mod b). The pair shrinks fast, and when the second number reaches 0 the first one is the greatest common divisor.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const ja = step.state.values[0] ?? 0;
    const jb = step.state.values[1] ?? 0;
    const r = variable(step, "r");
    const roles = rolesOf(step);
    const cells = [
      { main: String(ja), sub: "big jar (a)", tone: roleTone(roles.get(0)) },
      { main: String(jb), sub: "small jar (b)", tone: roleTone(roles.get(1)) },
    ];
    const a0 = typeof trace.input?.a === "number" ? trace.input.a : ja;
    const b0 = typeof trace.input?.b === "number" ? trace.input.b : jb;
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `Two jars: ${a0} and ${b0}. Find the biggest cup that fills both exactly.`;
        break;
      case "loop":
        says = jb !== 0 ? `The small jar holds ${jb}, not 0, so there is more to pour.` : "The small jar is empty.";
        inCode = "while (b != 0)";
        break;
      case "remainder":
        says = `Scoop the small jar (${jb}) out of the big one (${ja}) as often as it fits. ${r} is left over.`;
        inCode = "r = a % b";
        break;
      case "shift":
        says = `The small jar takes the big one's place (${ja}) and the leftover becomes the small jar (${jb}). They share the same cups as before.`;
        inCode = "a = b; b = r";
        break;
      case "finish":
        says = `The small jar is empty, so the big one, ${ja}, is the biggest cup that fills both: the greatest common divisor of ${a0} and ${b0}.`;
        banner = { kind: "good", text: `gcd(${a0}, ${b0}) = ${ja}` };
        break;
    }
    return { cells, actors: [], says, inCode, banner, board: { label: "Leftover r", text: r === null ? "–" : String(r) } };
  },
};
