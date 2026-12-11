import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(""), usePathname: () => "/algorithms/x" }));

import { resolveLimits, runAlgorithm } from "@algovision/algorithms";
import type { Scene3D } from "../src/lib/scene3d/types";
import type { PileTrace } from "../src/lib/stories/types";
import { describeQueue, queueCast, SPACING } from "../src/lib/scene3d/queue-scene";
import { queueEnqueueDequeueStory } from "../src/lib/stories/queue-enqueue-dequeue";
import { Workspace } from "../src/components/workspace/workspace";

const traceOf = (input: unknown): PileTrace => {
  const r = runAlgorithm("queue-enqueue-dequeue", input, resolveLimits("standard"));
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.trace as unknown as PileTrace;
};
const vectors = JSON.parse(readFileSync(resolve(process.cwd(), "../../packages/algorithms/content/queue-enqueue-dequeue/vectors.json"), "utf8")) as { name: string; input: unknown }[];

describe("queue scene (3D description)", () => {
  it("keeps every person's identity: arrivals join the back, the front person is served", () => {
    const t = traceOf({ values: [10, 20, 30], removes: 2 });
    const ids: string[] = [];
    for (const s of t.steps) {
      const d = describeQueue(s, t);
      const line = d.actors.filter((a) => a.kind === "person" && !a.exit).sort((a, b) => a.x - b.x);
      // people stand in the line in arrival order, one slot apart, starting at the counter
      line.forEach((a, i) => expect(a.x).toBeCloseTo(i * SPACING));
      expect(line.map((a) => a.label)).toEqual(s.state.items.map(String));
      ids.push(line.map((a) => a.id).join(","));
    }
    const last = describeQueue(t.steps[t.steps.length - 1]!, t);
    expect(last.actors.filter((a) => a.kind === "person" && !a.exit).map((a) => a.label)).toEqual(["30"]);
  });
  it("the served person walks away holding a ticket, and is the same figure who stood at the front", () => {
    const t = traceOf({ values: [7, 8], removes: 1 });
    const before = describeQueue(t.steps.find((s) => s.state.items.length === 2)!, t).actors.find((a) => a.x === 0 && a.kind === "person")!;
    const serve = t.steps.find((s) => s.source.kind === "anchor" && s.source.id === "dequeue")!;
    const d = describeQueue(serve, t);
    const gone = d.actors.find((a) => a.exit)!;
    expect(gone.id).toBe(before.id);
    expect(gone.holds).toBe("ticket");
    expect(d.actors.find((a) => a.kind === "clerk")!.holds).toBe("ticket");
    // the next person moved up to the front
    expect(d.actors.find((a) => a.kind === "person" && !a.exit)!.x).toBe(0);
  });
  it("a new arrival starts away from the line and has a stable id", () => {
    const t = traceOf({ values: [1, 2, 3], removes: 0 });
    const cast = queueCast(t, t.steps.length - 1);
    expect(cast.line.map((p) => p.id)).toEqual([1, 2, 3]);
    const enq = t.steps.filter((s) => s.source.kind === "anchor" && s.source.id === "enqueue");
    const d = describeQueue(enq[1]!, t);
    const newest = d.actors.find((a) => a.label === "2")!;
    expect(newest.from!.x).toBeGreaterThan(newest.x);
  });
  it("serving an empty line changes nobody", () => {
    const t = traceOf({ values: [], removes: 1 });
    for (const s of t.steps) expect(describeQueue(s, t).actors.filter((a) => a.kind === "person")).toHaveLength(0);
  });
  it("describes every step of every test vector without leaving anyone out of place", () => {
    for (const v of vectors) {
      const t = traceOf(v.input);
      for (const s of t.steps) {
        const d = describeQueue(s, t);
        const ids = d.actors.map((a) => a.id);
        expect(new Set(ids).size, `${v.name} step ${s.index}`).toBe(ids.length);
        expect(d.actors.filter((a) => a.kind === "person" && !a.exit).length, `${v.name} step ${s.index}`).toBe(s.state.items.length);
        expect(d.minX).toBeLessThan(d.maxX);
      }
    }
  });
  it("is registered on the queue story only (stack stays on the classic scene)", () => {
    expect(queueEnqueueDequeueStory.scene3d).toBe(describeQueue);
  });
});

describe("queue story without 3D support", () => {
  it("keeps the classic scene (jsdom has no WebGL)", () => {
    render(<Workspace algorithmId="queue-enqueue-dequeue" />);
    expect(screen.getByTestId("story")).toBeInTheDocument();
    expect(screen.queryByTestId("scene3d-canvas")).toBeNull();
    expect(screen.queryByTestId("story-view-toggle")).toBeNull();
  });
});

describe("the generic 3D scenes (every row story and every stack or queue story)", () => {
  it("describes every step of every row story on every vector: one person per cell, unique figures, nothing invalid", async () => {
    const { STORIES: rows } = await import("../src/lib/stories");
    const { describeRow } = await import("../src/lib/scene3d/generic-scenes");
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    for (const story of rows) {
      const vs = JSON.parse(readFileSync(resolve(process.cwd(), "../../packages/algorithms/content", story.id, "vectors.json"), "utf8")) as { name: string; input: unknown }[];
      for (const v of vs.slice(0, 4)) {
        const r = runAlgorithm(story.id, v.input, resolveLimits("standard"));
        if (!r.ok) throw new Error(story.id);
        const t = r.trace as unknown as Parameters<typeof describeRow>[2];
        for (const s of t.steps) {
          const d = describeRow(story, s, t);
          const where = `${story.id} / ${v.name} / step ${s.index}`;
          const ids = d.actors.map((a) => a.id);
          expect(new Set(ids).size, where).toBe(ids.length);
          if (story.id === "n-queens-count") {
            // a chessboard: n x n squares, and one queen for each row that has chosen a column
            const n = story.frame(s, t).cells.length;
            expect(d.actors.filter((a) => a.kind === "tile").length, where).toBe(n * n);
            expect(d.actors.filter((a) => a.item === "queen").length, where).toBe(story.frame(s, t).cells.filter((c) => c.main !== "–").length);
          } else expect(d.actors.filter((a) => (a.kind === "person" || a.kind === "item") && a.item !== "water").length, where).toBe(story.frame(s, t).cells.length);
          for (const a of d.actors) {
            expect(Number.isFinite(a.x) && Number.isFinite(a.z), where).toBe(true);
            expect(`${a.label ?? ""}${a.name ?? ""}`, where).not.toMatch(/undefined|NaN|null/);
          }
        }
      }
    }
  });
  it("describes every step of every stack and queue story: plates match the stack, people match the line, ids unique", async () => {
    const { PILE_STORIES } = await import("../src/lib/stories");
    const { describePile } = await import("../src/lib/scene3d/generic-scenes");
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    for (const story of PILE_STORIES) {
      const vs = JSON.parse(readFileSync(resolve(process.cwd(), "../../packages/algorithms/content", story.id, "vectors.json"), "utf8")) as { name: string; input: unknown }[];
      for (const v of vs.slice(0, 4)) {
        const r = runAlgorithm(story.id, v.input, resolveLimits("standard"));
        if (!r.ok) throw new Error(story.id);
        const t = r.trace as unknown as Parameters<typeof describePile>[2];
        for (const s of t.steps) {
          const d = describePile(story, s, t);
          const where = `${story.id} / ${v.name} / step ${s.index}`;
          const ids = d.actors.map((a) => a.id);
          expect(new Set(ids).size, where).toBe(ids.length);
          const kind = story.shape === "stack" ? "plate" : "person";
          if (story.id !== "queue-enqueue-dequeue") expect(d.actors.filter((a) => a.kind === kind && !a.exit).length, where).toBe(s.state.items.length);
        }
      }
    }
  });
  it("keeps identity: swapped people are the same people, a pop removes only the top plate", async () => {
    const { trackIds } = await import("../src/lib/scene3d/identity");
    const ids = trackIds([["3", "1", "2"], ["1", "3", "2"], ["1", "3"], ["1", "3", "9"]]);
    expect(ids[1]).toEqual([ids[0]![1], ids[0]![0], ids[0]![2]]);
    expect(ids[2]).toEqual([ids[1]![0], ids[1]![1]]);
    expect(ids[3]!.slice(0, 2)).toEqual(ids[2]);
    expect(ids[3]![2]).not.toBe(ids[0]![2]);
    expect(trackIds([["a", "b", "c"], ["b", "c"]])[1]).toEqual([1, 2]);
  });
  it("describes every step of every linked-list story as a train: one wagon per node, unique figures", async () => {
    const { CHAIN_STORIES } = await import("../src/lib/stories");
    const { describeChain } = await import("../src/lib/scene3d/generic-scenes");
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    for (const story of CHAIN_STORIES) {
      const vs = JSON.parse(readFileSync(resolve(process.cwd(), "../../packages/algorithms/content", story.id, "vectors.json"), "utf8")) as { name: string; input: unknown }[];
      for (const v of vs.slice(0, 4)) {
        const r = runAlgorithm(story.id, v.input, resolveLimits("standard"));
        if (!r.ok) throw new Error(story.id);
        const t = r.trace as unknown as Parameters<typeof describeChain>[2];
        for (const s of t.steps) {
          const d = describeChain(story, s, t);
          const where = `${story.id} / ${v.name} / step ${s.index}`;
          const ids = d.actors.map((a) => a.id);
          expect(new Set(ids).size, where).toBe(ids.length);
          expect(d.actors.filter((a) => a.kind === "crate").length, where).toBe(s.state.nodes.length);
          for (const a of d.actors) expect(Number.isFinite(a.x) && Number.isFinite(a.z), where).toBe(true);
        }
      }
    }
  });
  it("describes every step of every tree, graph, grid and trie story: one figure per node, unique ids, finite places", async () => {
    const stories = await import("../src/lib/stories");
    const maps = await import("../src/lib/scene3d/map-scenes");
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const groups = [
      { list: stories.TREE_STORIES, build: maps.describeTree, kind: "orb", count: (s: { state: { nodes: unknown[] } }) => s.state.nodes.length },
      { list: stories.TRIE_STORIES, build: maps.describeTrie, kind: "orb", count: (s: { state: { nodes: unknown[] } }) => s.state.nodes.length },
      { list: stories.GRAPH_STORIES, build: maps.describeGraph, kind: "house", count: (s: { state: { nodes: unknown[] } }) => s.state.nodes.length },
      { list: stories.GRID_STORIES, build: maps.describeGrid, kind: "tile", count: (s: { state: { cells: unknown[] } }) => s.state.cells.length },
    ];
    for (const g of groups) {
      for (const story of g.list as readonly { id: string }[]) {
        const vs = JSON.parse(readFileSync(resolve(process.cwd(), "../../packages/algorithms/content", story.id, "vectors.json"), "utf8")) as { name: string; input: unknown }[];
        for (const v of vs.slice(0, 3)) {
          const r = runAlgorithm(story.id, v.input, resolveLimits("standard"));
          if (!r.ok) throw new Error(story.id);
          const t = r.trace as unknown as { steps: { index: number; state: never }[] };
          for (const s of t.steps) {
            const d = (g.build as unknown as (a: unknown, b: unknown, c: unknown) => Scene3D)(story, s, t);
            const where = `${story.id} / ${v.name} / step ${s.index}`;
            const ids = d.actors.map((a) => a.id);
            expect(new Set(ids).size, where).toBe(ids.length);
            expect(d.actors.filter((a) => a.kind === g.kind).length, where).toBe(g.count(s as never));
            for (const a of d.actors) expect(Number.isFinite(a.x) && Number.isFinite(a.z) && Number.isFinite(a.y ?? 0), where).toBe(true);
            const pids = d.props.map((p) => p.id);
            expect(new Set(pids).size, where).toBe(pids.length);
            expect(d.minX, where).toBeLessThan(d.maxX);
          }
        }
      }
    }
  });
  it("every object look names a real story and a kind the stage can build", async () => {
    const { LOOKS } = await import("../src/lib/scene3d/looks");
    const { STORIES: rows } = await import("../src/lib/stories");
    const ids = new Set(rows.map((x) => x.id));
    const kinds = ["chair", "cup", "pencil", "locker", "step", "crate", "book", "car", "building", "lamp", "coin", "jar"];
    for (const [id, look] of Object.entries(LOOKS)) {
      expect(ids.has(id), id).toBe(true);
      expect(kinds, id).toContain(look);
    }
    // the stories that say nothing keep people only when people are the point
    const people = rows.filter((x) => !x.look && !LOOKS[x.id]).map((x) => x.id).sort();
    expect(people).toEqual(["bubble-sort", "find-duplicate-floyd", "first-repeating-element", "majority-element-boyer-moore", "remove-duplicates-sorted", "selection-sort", "three-sum-count"].filter((id) => !rows.find((x) => x.id === id)?.look).sort());
  });
});

describe("story of the day", () => {
  it("picks the same story for the same day, a different one the next day, and never fails on an empty list", async () => {
    const { pickStory } = await import("../src/components/home/story-of-the-day");
    const list = [1, 2, 3].map((n) => ({ id: `s${n}`, title: `T${n}`, emoji: "x", hook: "h" }));
    expect(pickStory(list, 10)).toEqual(pickStory(list, 10));
    expect(pickStory(list, 10)?.id).not.toBe(pickStory(list, 11)?.id);
    expect(pickStory(list, -1)?.id).toBe("s3");
    expect(pickStory([], 5)).toBeNull();
  });
});

describe("low-end handling", () => {
  it("lowers the quality only when frames really are slow, and needs enough samples to decide", async () => {
    const { slow } = await import("../src/components/scene3d/low-end");
    expect(slow(Array(10).fill(100))).toBe(false);
    expect(slow(Array(30).fill(16))).toBe(false);
    expect(slow(Array(30).fill(60))).toBe(true);
    expect(slow([...Array(25).fill(16), ...Array(5).fill(200)])).toBe(false);
  });
});

describe("stories page filter", () => {
  it("filters by words, topic and watched state", async () => {
    const { filterStories } = await import("../src/components/stories/stories-browser");
    const card = (id: string, topic: string, title: string) => ({ id, title, emoji: "x", hook: `hook of ${title}`, algorithm: title, topic, level: "beginner" });
    const cards = [card("a", "Sorting", "Bubble sort"), card("b", "Sorting", "Merge sort"), card("c", "Graphs", "Dijkstra")];
    expect(filterStories(cards, "", "all", false, new Set()).length).toBe(3);
    expect(filterStories(cards, "sort bubble", "all", false, new Set()).map((c) => c.id)).toEqual(["a"]);
    expect(filterStories(cards, "", "Graphs", false, new Set()).map((c) => c.id)).toEqual(["c"]);
    expect(filterStories(cards, "", "all", true, new Set(["a", "c"])).map((c) => c.id)).toEqual(["b"]);
    expect(filterStories(cards, "zzz", "all", false, new Set())).toEqual([]);
  });
});

describe("story journey", () => {
  it("orders chapters gentlest first, easiest story first inside a chapter, and continues with the first unwatched story", async () => {
    const { buildJourney, nextStory } = await import("../src/components/stories/stories-browser");
    const c = (id: string, topic: string, level: string, algorithm = id) => ({ id, title: id, emoji: "x", hook: "h", algorithm, topic, level });
    const cards = [c("g2", "Graphs", "advanced"), c("g1", "Graphs", "intermediate"), c("a2", "Arrays", "beginner", "b"), c("a1", "Arrays", "beginner", "a")];
    const ch = buildJourney(cards);
    expect(ch.map((x) => x.topic)).toEqual(["Arrays", "Graphs"]);
    expect(ch[0]!.cards.map((x) => x.id)).toEqual(["a1", "a2"]);
    expect(ch[1]!.cards.map((x) => x.id)).toEqual(["g1", "g2"]);
    expect(nextStory(ch, new Set())?.story.id).toBe("a1");
    expect(nextStory(ch, new Set(["a1", "g1"]))).toEqual({ story: expect.objectContaining({ id: "a2" }), chapter: 1 });
    expect(nextStory(ch, new Set(["a1", "a2"]))?.chapter).toBe(2);
    expect(nextStory(ch, new Set(["a1", "a2", "g1", "g2"]))).toBeNull();
  });
});

describe("story journey order", () => {
  it("teaches lines and searching before graphs, and puts unlisted topics last", async () => {
    const { buildJourney } = await import("../src/components/stories/stories-browser");
    const c = (topic: string) => ({ id: topic, title: topic, emoji: "x", hook: "h", algorithm: topic, topic, level: "beginner" });
    const order = buildJourney(["Graph Algorithms", "Mystery Topic", "Searching Basics", "Array Basics"].map(c)).map((x) => x.topic);
    expect(order).toEqual(["Array Basics", "Searching Basics", "Graph Algorithms", "Mystery Topic"]);
  });
});

describe("chapter quiz", () => {
  const story = (n: number) => ({ id: `s${n}`, title: `Story ${n}`, hook: `Everyday hook number ${n} with enough words`, algorithm: `Algo ${n}` });
  const chapter = [1, 2, 3, 4, 5, 6].map(story);
  const others = [7, 8, 9].map(story);

  it("asks up to 5 questions, each with the right answer among 4 distinct options", async () => {
    const { buildChapterQuiz } = await import("../src/lib/story-quiz");
    const qs = buildChapterQuiz(chapter, others, 1);
    expect(qs.length).toBe(5);
    for (const q of qs) {
      expect(q.options.length).toBe(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answer]).toMatch(/^Algo \d$/);
      expect(q.explanation).toContain(q.options[q.answer]!);
    }
    expect(new Set(qs.map((q) => q.id)).size).toBe(5);
  });
  it("is repeatable for a seed, differs for another, and borrows wrong options when the chapter is small", async () => {
    const { buildChapterQuiz } = await import("../src/lib/story-quiz");
    expect(buildChapterQuiz(chapter, others, 3)).toEqual(buildChapterQuiz(chapter, others, 3));
    expect(buildChapterQuiz(chapter, others, 3)).not.toEqual(buildChapterQuiz(chapter, others, 4));
    const small = buildChapterQuiz([story(1), story(2)], others, 1);
    expect(small.length).toBe(2);
    expect(small.every((q) => q.options.length === 4 && new Set(q.options).size === 4)).toBe(true);
    expect(buildChapterQuiz([], others, 1)).toEqual([]);
  });
  it("passes at 80 percent and never on an empty quiz; remembers passed chapters once", async () => {
    const { passed } = await import("../src/lib/story-quiz");
    expect(passed(4, 5)).toBe(true);
    expect(passed(3, 5)).toBe(false);
    expect(passed(0, 0)).toBe(false);
    const { markChapterPassed, readPassedChapters } = await import("../src/lib/story-progress");
    localStorage.clear();
    expect(markChapterPassed("Sorting")).toBe(true);
    expect(markChapterPassed("Sorting")).toBe(false);
    expect(readPassedChapters()).toEqual(["Sorting"]);
    localStorage.setItem("av-chapters-passed", "oops");
    expect(readPassedChapters()).toEqual([]);
  });
});

describe("journey progress", () => {
  it("is done only when every story is watched and every chapter quiz is passed", async () => {
    const { journeyProgress, readJourneyFinished, noteJourneyFinished } = await import("../src/lib/story-progress");
    const ids = ["a", "b", "c"];
    const topics = ["T1", "T2"];
    expect(journeyProgress(ids, topics, [], [])).toEqual({ watched: 0, totalStories: 3, passed: 0, totalChapters: 2, done: false });
    expect(journeyProgress(ids, topics, ids, ["T1"]).done).toBe(false);
    expect(journeyProgress(ids, topics, ["a", "b"], topics).done).toBe(false);
    expect(journeyProgress(ids, topics, [...ids, "zzz"], [...topics, "other"])).toMatchObject({ watched: 3, passed: 2, done: true });
    expect(journeyProgress([], [], [], []).done).toBe(false);
    localStorage.clear();
    expect(readJourneyFinished()).toBeNull();
    expect(noteJourneyFinished("2026-12-01")).toBe("2026-12-01");
    expect(noteJourneyFinished("2027-01-05")).toBe("2026-12-01");
    localStorage.setItem("av-journey-finished", "not a date");
    expect(readJourneyFinished()).toBeNull();
  });
});

describe("story progress sync", () => {
  it("merges the account's progress into this browser as a union with the earlier finish day, and never removes anything", async () => {
    const { applyRemote, localSnapshot, markWatched, noteJourneyFinished, clearStoryProgress, SYNCED_EVENT } = await import("../src/lib/story-progress");
    localStorage.clear();
    markWatched("binary-search");
    noteJourneyFinished("2026-12-05");
    let announced = 0;
    const on = () => announced++;
    window.addEventListener(SYNCED_EVENT, on);
    expect(applyRemote({ watched: ["binary-search", "bubble-sort", "BAD ID"], chaptersPassed: ["Sorting"], finishedOn: "2026-12-01" })).toBe(true);
    expect(localSnapshot()).toEqual({ watched: ["binary-search", "bubble-sort"], chaptersPassed: ["Sorting"], finishedOn: "2026-12-01" });
    expect(applyRemote({ watched: [], chaptersPassed: [], finishedOn: "2026-12-09" })).toBe(false);
    expect(announced).toBe(1);
    clearStoryProgress();
    expect(localSnapshot()).toEqual({ watched: [], chaptersPassed: [], finishedOn: null });
    window.removeEventListener(SYNCED_EVENT, on);
  });

  it("announces local changes so the sync can send them", async () => {
    const { markWatched, markChapterPassed, CHANGED_EVENT } = await import("../src/lib/story-progress");
    localStorage.clear();
    let n = 0;
    const on = () => n++;
    window.addEventListener(CHANGED_EVENT, on);
    markWatched("x-story");
    markWatched("x-story");
    markChapterPassed("Sorting");
    expect(n).toBe(2);
    window.removeEventListener(CHANGED_EVENT, on);
  });

  it("sends the local progress, merges the reply, and reports failure without losing anything", async () => {
    const { syncStories } = await import("../src/lib/story-sync");
    const { localSnapshot, markWatched } = await import("../src/lib/story-progress");
    localStorage.clear();
    markWatched("a-story");
    const request = vi.fn().mockResolvedValue({ watched: ["a-story", "b-story"], chaptersPassed: ["Sorting"], finishedOn: null });
    expect(await syncStories({ request } as never)).toBe(true);
    expect(request).toHaveBeenCalledWith("/api/v1/me/stories", { method: "PUT", body: { watched: ["a-story"], chaptersPassed: [], finishedOn: null } });
    expect(localSnapshot().watched).toEqual(["a-story", "b-story"]);
    const failing = vi.fn().mockRejectedValue(new Error("offline"));
    expect(await syncStories({ request: failing } as never)).toBe(false);
    expect(localSnapshot().watched).toEqual(["a-story", "b-story"]);
    const garbage = vi.fn().mockResolvedValue({ nonsense: true });
    expect(await syncStories({ request: garbage } as never)).toBe(true);
    expect(localSnapshot().watched).toEqual(["a-story", "b-story"]);
  });
});

describe("share card", () => {
  it("puts only the chosen words on the card, trimmed and limited", async () => {
    const { shareCardSpec, wrapLines } = await import("../src/lib/share-card");
    const base = { kicker: "Story Journey", headline: "I finished it", details: ["one", "two", "three", "four"], day: "2026-12-01" };
    const without = shareCardSpec(base);
    expect(without.name).toBeNull();
    expect(without.details).toEqual(["one", "two", "three"]);
    expect(without.brand).toBe("AlgoMigo");
    expect(without.date).toMatch(/2026/);
    expect(shareCardSpec({ ...base, name: "  Grace   Hopper " }).name).toBe("Grace Hopper");
    expect(shareCardSpec({ ...base, name: "x".repeat(200) }).name!.length).toBeLessThanOrEqual(60);
    expect(shareCardSpec({ ...base, day: "nonsense" }).date).toBe("");
    expect(wrapLines("aa bb cc dd", 5, (s) => s.length)).toEqual(["aa bb", "cc dd"]);
    expect(wrapLines("supercalifragilistic a", 5, (s) => s.length)).toEqual(["supercalifragilistic", "a"]);
    expect(wrapLines("", 5, (s) => s.length)).toEqual([]);
  });
});
