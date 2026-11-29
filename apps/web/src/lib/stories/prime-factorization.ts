import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { roleTone } from "./ledger-util";
import { rolesOf } from "./string-util";

/** A number is a block that is split by smaller and smaller dividers until only prime pieces are left. */
export const primeFactorizationStory: Story = {
  id: "prime-factorization",
  look: "coin",
  title: "Breaking the Big Coin Stack",
  emoji: "🪙",
  hook: "A big stack of n coins has to be split into equal smaller stacks, and each smaller stack must itself be unsplittable (a prime). Try the smallest divider first: 2. While it divides the stack evenly, split it and keep a note of the divider. When 2 stops working try 3, then 4 and so on. A divider only has to be tried while d times d is not more than what is left: if nothing smaller divided it, what remains is already a prime piece and goes in the notebook as it is.",
  cast: [
    { emoji: "🪙", name: "Coin stack", means: "n: what is left to split" },
    { emoji: "✂️", name: "Divider", means: "d: the size we try to split by" },
    { emoji: "📒", name: "Notebook", means: "the prime factors found so far" },
  ],
  moral: "Divide out each d as many times as it fits, then move to the next d. Stop when d times d passes what is left; the leftover, if more than 1, is the last prime factor. That takes at most about the square root of n tries.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const n = variable(step, "n") ?? (typeof trace.input?.n === "number" ? trace.input.n : 0);
    const d = variable(step, "d");
    const roles = rolesOf(step);
    const start = typeof trace.input?.n === "number" ? trace.input.n : n;
    const cells = step.state.values.map((v, i) => ({ main: String(v), sub: `factor ${i + 1}`, tone: roleTone(roles.get(i)) }));
    const factors = step.state.values;
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `Split ${start} into prime pieces. The notebook below fills up with the pieces we find.`;
        break;
      case "init":
        says = "Start with the smallest divider, 2.";
        inCode = "d = 2";
        break;
      case "loop":
        says = `${d} times ${d} is ${(d ?? 0) * (d ?? 0)}, not more than ${n}, so ${d} could still divide ${n}.`;
        inCode = "while (d * d <= n)";
        break;
      case "check":
        says = `Does ${d} divide ${n} evenly? Yes.`;
        inCode = "if (n % d == 0)";
        break;
      case "divide":
        says = `Write ${d} in the notebook and split: ${n} coins are left. Try the same divider again.`;
        inCode = "factors.add(d); n /= d";
        break;
      case "next":
        says = `${d} does not divide ${n}, so try the next divider.`;
        break;
      case "remainder":
        says = `Nothing up to the square root divided ${n}, so what is left, ${n}, is itself a prime. Write it down too.`;
        inCode = "if (n > 1) factors.add(n)";
        break;
      case "finish":
        says = factors.length ? `All done: ${start} = ${factors.join(" × ")}, and every piece is prime.` : `${start} has no prime factors.`;
        banner = { kind: factors.length ? "good" : "info", text: factors.length ? `${start} = ${factors.join(" × ")}` : `${start} has no prime factors.` };
        break;
    }
    return { cells, actors: [], says, inCode, banner, board: { label: "Left to split · divider", text: `${n} · ${d ?? "–"}` } };
  },
};
