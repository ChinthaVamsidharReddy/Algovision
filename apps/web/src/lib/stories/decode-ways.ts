import { anchorOf, variable, type Story, type StoryFrame } from "./types";
import { helperAt, inputList, tableCells } from "./dp-util";

/** Jars filled with "ways so far": each digit can be a letter on its own, and often together with the digit before it. */
export const decodeWaysStory: Story = {
  id: "decode-ways",
  look: "jar",
  title: "The Secret Code Jars",
  emoji: "🔐",
  hook: "A message was written as digits, where 1 stands for A, 2 for B, up to 26 for Z. The digits 11 could be AA (1 and 1) or K (11), so a string of digits can often be read in more than one way. How many ways in all? Go digit by digit and keep a jar for each position that holds the number of ways to read everything up to there. A digit on its own adds the jar before it, and the last two digits together, if they form a letter from 10 to 26, add the jar two before.",
  cast: [
    { emoji: "🕵️", name: "Decoder", means: "i: the digit being read" },
    { emoji: "🫙", name: "Jar", means: "dp[i]: ways to read the first i digits" },
    { emoji: "🔤", name: "Pair", means: "two digits read as one letter, if 10 to 26" },
  ],
  moral: "dp[i] = (digit alone is a letter ? dp[i - 1] : 0) + (last two digits are 10 to 26 ? dp[i - 2] : 0). Only the last two jars matter, and the answer is the last jar.",
  frame(step, trace): StoryFrame {
    const a = anchorOf(step);
    const digits = inputList(trace);
    const n = digits.length;
    const i = variable(step, "i");
    const ways = variable(step, "ways");
    const cells = tableCells(step, trace, (p) => (p === 0 ? "nothing read" : `digit ${p}: ${digits[p - 1] ?? "?"}`.replace("?", "–")));
    const actors = a === "fill" ? helperAt("🕵️", "Decoder", i, step.state.values.length) : [];
    let says = step.explanation;
    let inCode: string | undefined;
    let banner: StoryFrame["banner"];
    switch (a) {
      case "entry":
        says = n === 0 ? "There are no digits, so there is nothing to read." : `The digits ${digits.join("")} are a secret message (1 is A, 2 is B ... 26 is Z). Count the ways to read it.`;
        break;
      case "init":
        says = n === 1 ? `One digit, ${digits[0]}: ${digits[0] === 0 ? "a lone 0 is no letter, so there are 0 ways" : "it is a letter, so there is 1 way"}.` : "The empty message has 1 way (read nothing). The first digit alone gives 1 way if it is not 0.";
        inCode = "dp[0] = 1; dp[1] = nums[0] != 0 ? 1 : 0";
        break;
      case "fill":
        says = step.explanation;
        inCode = "dp[i] = (one ? dp[i - 1] : 0) + (two ? dp[i - 2] : 0)";
        break;
      case "finish":
        says = `All digits are read. The message can be decoded in ${ways} ${ways === 1 ? "way" : "ways"}.`;
        banner = { kind: ways === 0 ? "bad" : "good", text: `${ways} ${ways === 1 ? "way" : "ways"}.` };
        break;
    }
    return { cells, actors, says, inCode, banner, board: { label: "Ways so far", text: ways === null ? "–" : String(ways) } };
  },
};
