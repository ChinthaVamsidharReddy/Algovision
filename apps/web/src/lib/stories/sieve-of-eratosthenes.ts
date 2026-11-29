import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { roleTone } from "./ledger-util";
import { rolesOf } from "./string-util";

/** A tray of numbered tokens: take the next token still standing and knock down every multiple of it. What is left standing is prime. */
export const sieveStory: Story = {
  id: "sieve-of-eratosthenes",
  look: "coin",
  title: "The Tray of Tokens",
  emoji: "🪙",
  hook: "Lay out numbered tokens from 2 up to n. Take the first token that is still standing, say 2. It stays, because it is prime, but every multiple of it (4, 6, 8, ...) is certainly not prime, so knock those over. Move on to the next token still standing and do the same. You only need to do this for tokens up to the square root of n, because anything bigger that is not prime has already been knocked over by a smaller one. The tokens left standing are the primes.",
  cast: [
    { emoji: "🧑‍🍳", name: "Sifter", means: "p: the token whose multiples are knocked over" },
    { emoji: "🪙", name: "Token", means: "a number that might still be prime" },
    { emoji: "💥", name: "Knocked over", means: "marked as not prime" },
  ],
  moral: "Each prime crosses out its multiples, starting at p squared. What survives is exactly the list of primes, found without ever dividing.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const n = variable(step, "n") ?? (typeof trace.input?.n === "number" ? trace.input.n : 0);
    const p = variable(step, "p");
    const m = variable(step, "m");
    const roles = rolesOf(step);
    const cells = step.state.values.map((v, i) => {
      if (i < 2) return { main: "–", sub: String(i), tone: "dim" as const };
      if (v === 0) return { main: "✗", sub: String(i), tone: "dim" as const };
      return { main: String(i), sub: a === "finish" ? "prime" : String(i), tone: a === "finish" ? ("good" as const) : i === p ? ("hit" as const) : i === m ? ("warn" as const) : roleTone(roles.get(i)) === "dim" ? ("plain" as const) : ("plain" as const) };
    });
    const actors = ["loop", "check-prime", "mark"].includes(a) && p !== null && p >= 0 && p < cells.length ? [{ id: "s", emoji: "🧑‍🍳", name: "Sifter", at: p }] : [];
    const primes = step.state.values.filter((v, i) => i >= 2 && v === 1).length;
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = `Count the primes up to ${n}. Lay out the tokens 2 to ${n} and start knocking down the multiples.`;
        break;
      case "init":
        says = "0 and 1 are not prime, so they are taken off the tray. Every other token starts standing.";
        inCode = "isPrime[0] = isPrime[1] = false";
        break;
      case "loop":
        says = `Try p = ${p}. Only numbers up to the square root of ${n} need a turn.`;
        inCode = "for (p = 2; p * p <= n; p++)";
        break;
      case "check-prime":
        says = `Token ${p} is still standing, so it is prime. Knock down its multiples, starting at ${(p ?? 0) * (p ?? 0)}.`;
        inCode = "if (isPrime[p])";
        break;
      case "mark":
        says = `${m} is a multiple of ${p}, so it cannot be prime. Knock it over.`;
        inCode = "isPrime[m] = false";
        break;
      case "finish":
        says = `The tokens still standing are the primes: ${step.state.values.flatMap((v, i) => (i >= 2 && v === 1 ? [i] : [])).join(", ")}. There are ${primes}.`;
        banner = { kind: "good", text: `${primes} primes up to ${n}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Standing tokens", text: String(primes) } };
  },
};
