/**
 * Keeps one identity per item while a list changes from step to step, so a figure that is still in the list walks to its new place
 * instead of being replaced by a new one. Works from what the lists show (texts), so any story can use it.
 */
export function trackIds(lists: readonly (readonly string[])[]): number[][] {
  const out: number[][] = [];
  let next = 0;
  let prevTexts: readonly string[] = [];
  let prevIds: number[] = [];
  for (const texts of lists) {
    let ids: number[];
    if (out.length === 0) ids = texts.map(() => next++);
    else ids = follow(prevTexts, prevIds, texts, () => next++);
    out.push(ids);
    prevTexts = texts;
    prevIds = ids;
  }
  return out;
}

function follow(prev: readonly string[], ids: number[], now: readonly string[], fresh: () => number): number[] {
  if (same(prev, now)) return ids;
  // the same values in another order (a swap, a sort step): everybody keeps their identity and moves
  if (prev.length === now.length && new Set(prev).size === prev.length && new Set(now).size === now.length) {
    const byText = new Map(prev.map((t, i) => [t, ids[i]!]));
    if (now.every((t) => byText.has(t))) return now.map((t) => byText.get(t)!);
  }
  // the first ones left (a queue or a window moving on)
  for (let k = 1; k <= prev.length - now.length; k++) {
    if (same(prev.slice(k), now)) return ids.slice(k);
  }
  // shared start: the tail changed (a push, a pop, or a replaced item)
  let p = 0;
  while (p < prev.length && p < now.length && prev[p] === now[p]) p++;
  // an item joined in the middle or the front
  const keep = ids.slice(0, p);
  if (prev.length === now.length) return [...keep, ...now.slice(p).map((_, i) => ids[p + i]!)];
  return [...keep, ...now.slice(p).map(() => fresh())];
}

function same(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((t, i) => t === b[i]);
}
