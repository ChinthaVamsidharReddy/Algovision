/**
 * Which stories this learner has watched to the end, kept in this browser (like the activity days). A story counts
 * once its last step has been reached. Storage can be blocked or full: then nothing is remembered and nothing breaks.
 */
const KEY = "av-stories-watched";

export function readWatched(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(raw)
      ? [
          ...new Set(
            raw.filter(
              (s): s is string =>
                typeof s === "string" && /^[a-z0-9-]{1,80}$/.test(s),
            ),
          ),
        ]
      : [];
  } catch {
    return [];
  }
}

/** Returns true when this story is newly counted. */
export function markWatched(id: string): boolean {
  try {
    const have = readWatched();
    if (have.includes(id) || !/^[a-z0-9-]{1,80}$/.test(id)) return false;
    localStorage.setItem(KEY, JSON.stringify([...have, id]));
    return true;
  } catch {
    return false;
  }
}

const PASSED_KEY = "av-chapters-passed";

/** Topics whose chapter quiz was passed (kept in this browser, like the watched stories). */
export function readPassedChapters(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PASSED_KEY) ?? "[]") as unknown;
    return Array.isArray(raw)
      ? [
          ...new Set(
            raw.filter(
              (s): s is string =>
                typeof s === "string" && s.length > 0 && s.length <= 80,
            ),
          ),
        ]
      : [];
  } catch {
    return [];
  }
}

export function markChapterPassed(topic: string): boolean {
  try {
    const have = readPassedChapters();
    if (have.includes(topic) || topic.length === 0 || topic.length > 80)
      return false;
    localStorage.setItem(PASSED_KEY, JSON.stringify([...have, topic]));
    return true;
  } catch {
    return false;
  }
}

export interface JourneyProgress {
  watched: number;
  totalStories: number;
  passed: number;
  totalChapters: number;
  done: boolean;
}

/** How far the learner is on the whole journey: every story watched and every chapter quiz passed. Pure. */
export function journeyProgress(
  storyIds: readonly string[],
  topics: readonly string[],
  watched: readonly string[],
  passedTopics: readonly string[],
): JourneyProgress {
  const w = new Set(watched);
  const p = new Set(passedTopics);
  const watchedCount = storyIds.filter((id) => w.has(id)).length;
  const passedCount = topics.filter((t) => p.has(t)).length;
  return {
    watched: watchedCount,
    totalStories: storyIds.length,
    passed: passedCount,
    totalChapters: topics.length,
    done:
      storyIds.length > 0 &&
      topics.length > 0 &&
      watchedCount === storyIds.length &&
      passedCount === topics.length,
  };
}

const FINISHED_KEY = "av-journey-finished";

/** The day (YYYY-MM-DD) the journey was first seen complete; set once and then kept. */
export function readJourneyFinished(): string | null {
  try {
    const v = localStorage.getItem(FINISHED_KEY);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

export function noteJourneyFinished(today: string): string {
  const have = readJourneyFinished();
  if (have) return have;
  try {
    localStorage.setItem(FINISHED_KEY, today);
  } catch {
    /* storage blocked: the date is shown for this visit only */
  }
  return today;
}
