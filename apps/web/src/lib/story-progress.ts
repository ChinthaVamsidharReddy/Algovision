/**
 * Which stories this learner has watched to the end, kept in this browser (like the activity days). A story counts
 * once its last step has been reached. Storage can be blocked or full: then nothing is remembered and nothing breaks.
 */
const KEY = "av-stories-watched";

export function readWatched(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? [...new Set(raw.filter((s): s is string => typeof s === "string" && /^[a-z0-9-]{1,80}$/.test(s)))] : [];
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
