/**
 * Which stories this learner has watched to the end, kept in this browser (like the activity days). A story counts
 * once its last step has been reached. Storage can be blocked or full: then nothing is remembered and nothing breaks.
 */
const KEY = "av-stories-watched";

/** Fired in this tab when the learner's own progress changes (a story watched, a quiz passed, the journey finished). */
export const CHANGED_EVENT = "av-story-progress";
/** Fired in this tab when progress from the account was merged into this browser. */
export const SYNCED_EVENT = "av-story-synced";

function announce(name: string) {
  try {
    if (typeof window !== "undefined") window.dispatchEvent(new Event(name));
  } catch {
    /* nothing is listening: fine */
  }
}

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
    announce(CHANGED_EVENT);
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
    announce(CHANGED_EVENT);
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
    announce(CHANGED_EVENT);
  } catch {
    /* storage blocked: the date is shown for this visit only */
  }
  return today;
}

/** What is kept in this browser, in the shape the API exchanges. */
export interface StorySnapshot {
  watched: string[];
  chaptersPassed: string[];
  finishedOn: string | null;
}

export function localSnapshot(): StorySnapshot {
  return {
    watched: readWatched(),
    chaptersPassed: readPassedChapters(),
    finishedOn: readJourneyFinished(),
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Merges what the account has into this browser: a union of stories and chapters, and the earlier finish day.
 * Nothing is ever removed. Returns true when something new arrived; announces it so open screens refresh.
 */
export function applyRemote(remote: StorySnapshot): boolean {
  try {
    const local = localSnapshot();
    const watched = [...new Set([...local.watched, ...remote.watched.filter((s) => /^[a-z0-9-]{1,80}$/.test(s))])];
    const passed = [
      ...new Set([...local.chaptersPassed, ...remote.chaptersPassed.filter((s) => s.length > 0 && s.length <= 80)]),
    ];
    const days = [local.finishedOn, remote.finishedOn && DAY.test(remote.finishedOn) ? remote.finishedOn : null]
      .filter((d): d is string => d !== null)
      .sort();
    const finished = days[0] ?? null;
    const changed =
      watched.length !== local.watched.length ||
      passed.length !== local.chaptersPassed.length ||
      finished !== local.finishedOn;
    if (!changed) return false;
    localStorage.setItem(KEY, JSON.stringify(watched));
    localStorage.setItem(PASSED_KEY, JSON.stringify(passed));
    if (finished) localStorage.setItem(FINISHED_KEY, finished);
    announce(SYNCED_EVENT);
    return true;
  } catch {
    return false;
  }
}

/** Forgets the story progress in this browser (sign-out on a shared device); the account keeps its copy. */
export function clearStoryProgress(): void {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(PASSED_KEY);
    localStorage.removeItem(FINISHED_KEY);
    announce(SYNCED_EVENT);
  } catch {
    /* storage blocked: nothing was kept */
  }
}
