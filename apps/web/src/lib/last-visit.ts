/**
 * The algorithm the learner opened last, kept in this browser only, so Home can offer "Continue where you left off".
 * Every access is guarded: storage can be blocked, and then there is simply nothing to continue.
 */
export const LAST_VISIT_KEY = "av-last-visit";
export const VISIT_EVENT = "av-last-visit-changed";

export interface LastVisit {
  id: string;
  /** When it was opened (ISO time). */
  at: string;
}

export function rememberVisit(id: string, now: Date = new Date()): void {
  try {
    localStorage.setItem(LAST_VISIT_KEY, JSON.stringify({ id, at: now.toISOString() } satisfies LastVisit));
    window.dispatchEvent(new Event(VISIT_EVENT));
  } catch {
    /* ignore: nothing to continue next time */
  }
}

export function readLastVisit(): LastVisit | null {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_VISIT_KEY) ?? "null") as unknown;
    if (typeof raw !== "object" || raw === null) return null;
    const { id, at } = raw as Record<string, unknown>;
    return typeof id === "string" && id.length > 0 && id.length < 80 && typeof at === "string" ? { id, at } : null;
  } catch {
    return null;
  }
}

export function clearLastVisit(): void {
  try {
    localStorage.removeItem(LAST_VISIT_KEY);
  } catch {
    /* ignore */
  }
}

/** "today", "yesterday" or "3 days ago": how long ago the learner was here, in whole local days. Pure. */
export function ago(at: string, now: Date): string {
  const then = new Date(at);
  if (Number.isNaN(then.getTime())) return "";
  const day = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  const n = Math.max(0, day(now) - day(then));
  return n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`;
}
