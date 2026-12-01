/**
 * Chapter quiz for the story journey. Every question is built from the story texts themselves (the title or the opening of a
 * story) and asks which algorithm it teaches, so it checks that the picture stuck. Pure and seeded: the same seed gives the
 * same questions, a new seed gives a fresh round.
 */
export interface QuizStory {
  id: string;
  title: string;
  hook: string;
  algorithm: string;
}

export interface ChapterQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
}

export const PASS_RATIO = 0.8;
export const MAX_QUESTIONS = 5;

function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
}

function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Up to 5 questions about the chapter's stories; wrong options come from the chapter first, then from the other stories. */
export function buildChapterQuiz(
  chapter: readonly QuizStory[],
  others: readonly QuizStory[],
  seed: number,
): ChapterQuestion[] {
  const rand = rng(seed);
  const chosen = shuffle(chapter, rand).slice(0, MAX_QUESTIONS);
  return chosen.map((story, i) => {
    const pool = [
      ...new Set(
        [...shuffle(chapter, rand), ...shuffle(others, rand)].map(
          (s) => s.algorithm,
        ),
      ),
    ].filter((a) => a !== story.algorithm);
    const options = shuffle([story.algorithm, ...pool.slice(0, 3)], rand);
    const byHook = i % 2 === 1 && story.hook.length > 20;
    const hook =
      story.hook.length > 200
        ? `${story.hook.slice(0, 197).trimEnd()}…`
        : story.hook;
    return {
      id: `${story.id}-${i}`,
      prompt: byHook
        ? `A story begins: “${hook}” Which algorithm does it teach?`
        : `Which algorithm is told by the story “${story.title}”?`,
      options,
      answer: options.indexOf(story.algorithm),
      explanation: `“${story.title}” is the story of ${story.algorithm}.`,
    };
  });
}

export function passed(score: number, total: number): boolean {
  return total > 0 && score / total >= PASS_RATIO;
}
