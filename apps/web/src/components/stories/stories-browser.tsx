"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  journeyProgress,
  markChapterPassed,
  readPassedChapters,
  readWatched,
} from "@/lib/story-progress";
import { useStorySyncVersion } from "@/lib/use-story-sync-version";
import { ChapterQuiz } from "./chapter-quiz";

export interface StoryCard {
  id: string;
  title: string;
  emoji: string;
  hook: string;
  algorithm: string;
  topic: string;
  level: string;
}

/** Filters the story cards by words, topic and whether they were watched. Pure, so it can be tested. */
export function filterStories(
  cards: readonly StoryCard[],
  query: string,
  topic: string,
  onlyUnwatched: boolean,
  watched: ReadonlySet<string>,
): StoryCard[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return cards.filter((c) => {
    if (topic !== "all" && c.topic !== topic) return false;
    if (onlyUnwatched && watched.has(c.id)) return false;
    const hay = `${c.title} ${c.algorithm} ${c.topic} ${c.hook}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

const LEVEL_RANK: Record<string, number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
};

export interface Chapter {
  topic: string;
  cards: StoryCard[];
}

/** A gentle teaching order for the topics: lines first, then pointers and strings, then structures, then graphs and DP. Topics not listed follow, easiest first. */
const TOPIC_ORDER = [
  "Array Basics",
  "Searching Basics",
  "Elementary Sorting",
  "Two Pointer Technique",
  "Sliding Window Technique",
  "String Patterns",
  "Recursion Basics",
  "Linked List Basics",
  "Stack and Queue Basics",
  "Hash Tables",
  "Binary Tree Traversal",
  "Heaps and Priority Queues",
  "Greedy Choices",
  "Backtracking Search",
  "Graph Algorithms",
  "One-Dimensional DP",
  "Number Theory Basics",
  "Bit Tricks",
];

/** The guided journey: topics in teaching order, and inside a topic the easiest stories first. */
export function buildJourney(cards: readonly StoryCard[]): Chapter[] {
  const rank = (c: StoryCard) => LEVEL_RANK[c.level] ?? 1;
  const place = (t: string) => {
    const i = TOPIC_ORDER.indexOf(t);
    return i === -1 ? TOPIC_ORDER.length : i;
  };
  const by = new Map<string, StoryCard[]>();
  for (const c of cards) by.set(c.topic, [...(by.get(c.topic) ?? []), c]);
  return [...by.entries()]
    .map(([topic, list]) => ({
      topic,
      cards: [...list].sort(
        (a, b) => rank(a) - rank(b) || a.algorithm.localeCompare(b.algorithm),
      ),
    }))
    .sort(
      (a, b) =>
        place(a.topic) - place(b.topic) ||
        avg(a.cards, rank) - avg(b.cards, rank) ||
        a.topic.localeCompare(b.topic),
    );
}

function avg(list: readonly StoryCard[], f: (c: StoryCard) => number): number {
  return list.length === 0
    ? 0
    : list.reduce((n, c) => n + f(c), 0) / list.length;
}

/** The first story in journey order that has not been watched yet, or null when the whole journey is done. */
export function nextStory(
  chapters: readonly Chapter[],
  watched: ReadonlySet<string>,
): { story: StoryCard; chapter: number } | null {
  for (let i = 0; i < chapters.length; i++) {
    const story = chapters[i]!.cards.find((c) => !watched.has(c.id));
    if (story) return { story, chapter: i + 1 };
  }
  return null;
}

function JourneyCertificateCard({
  cards,
  chapters,
  watched,
  passedTopics,
}: {
  cards: readonly StoryCard[];
  chapters: readonly Chapter[];
  watched: ReadonlySet<string>;
  passedTopics: ReadonlySet<string>;
}) {
  const p = journeyProgress(
    cards.map((c) => c.id),
    chapters.map((c) => c.topic),
    [...watched],
    [...passedTopics],
  );
  return (
    <div
      className="rounded-xl border border-border bg-surface p-4"
      data-testid="journey-certificate-card"
    >
      {p.done ? (
        <>
          <p className="font-bold">You finished the whole journey! 🎓</p>
          <Link
            href="/stories/certificate"
            data-testid="journey-certificate-link"
            className="mt-2 inline-flex min-h-11 items-center rounded-md bg-accent px-4 font-semibold text-white"
          >
            Get your certificate
          </Link>
        </>
      ) : (
        <p className="text-sm text-muted">
          Journey certificate: {p.totalStories - p.watched} stories to watch and{" "}
          {p.totalChapters - p.passed} chapter quizzes to pass.{" "}
          <Link
            href="/stories/certificate"
            className="font-semibold text-accent underline"
          >
            See what is missing
          </Link>
        </p>
      )}
    </div>
  );
}

function Journey({
  cards,
  watched,
}: {
  cards: readonly StoryCard[];
  watched: ReadonlySet<string>;
}) {
  const chapters = useMemo(() => buildJourney(cards), [cards]);
  const [passedTopics, setPassedTopics] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const syncVersion = useStorySyncVersion();
  useEffect(
    () => setPassedTopics(new Set(readPassedChapters())),
    [syncVersion],
  );
  const next = nextStory(chapters, watched);
  return (
    <div className="space-y-4" data-testid="journey">
      <div className="rounded-xl border border-accent bg-surface p-4">
        {next ? (
          <>
            <p className="text-xs font-bold uppercase tracking-wide text-accent">
              Your next story · chapter {next.chapter}
            </p>
            <p className="mt-1 text-lg font-extrabold">
              <span aria-hidden="true">{next.story.emoji} </span>
              {next.story.title}
            </p>
            <p className="text-sm text-muted">{next.story.algorithm}</p>
            <Link
              href={`/algorithms/${next.story.id}`}
              data-testid="journey-next"
              className="mt-3 inline-flex min-h-11 items-center rounded-md bg-accent px-4 font-semibold text-white"
            >
              {watched.size === 0
                ? "Start the journey"
                : "Continue the journey"}
            </Link>
          </>
        ) : (
          <p className="font-bold">
            You have watched every story. Well done! 🎉
          </p>
        )}
      </div>
      <JourneyCertificateCard
        cards={cards}
        chapters={chapters}
        watched={watched}
        passedTopics={passedTopics}
      />
      <ol className="space-y-3">
        {chapters.map((ch, i) => {
          const done = ch.cards.filter((c) => watched.has(c.id)).length;
          return (
            <li
              key={ch.topic}
              className="rounded-xl border border-border bg-surface p-4"
              data-testid="journey-chapter"
            >
              <details open={next?.chapter === i + 1}>
                <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 font-bold">
                  <span>
                    Chapter {i + 1}: {ch.topic}
                  </span>
                  <span className="text-sm font-semibold text-muted">
                    {done} of {ch.cards.length}
                    {done === ch.cards.length ? " ✓" : ""}
                    {passedTopics.has(ch.topic) ? " · Quiz passed ★" : ""}
                  </span>
                </summary>
                <ol className="mt-2 space-y-1">
                  {ch.cards.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/algorithms/${c.id}`}
                        className="flex min-h-11 items-center gap-2 rounded-md px-2 hover:bg-surface-2"
                      >
                        <span aria-hidden="true">
                          {watched.has(c.id) ? "✅" : c.emoji}
                        </span>
                        <span className="grow">
                          {c.title}{" "}
                          <span className="text-sm text-muted">
                            · {c.algorithm}
                          </span>
                        </span>
                        {watched.has(c.id) && (
                          <span className="text-xs font-semibold text-success">
                            Watched
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ol>
                <ChapterQuiz
                  topic={ch.topic}
                  chapter={ch.cards}
                  others={cards.filter((c) => c.topic !== ch.topic)}
                  onPass={() => {
                    markChapterPassed(ch.topic);
                    setPassedTopics(new Set(readPassedChapters()));
                  }}
                />
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function StoriesBrowser({ cards }: { cards: readonly StoryCard[] }) {
  const [watched, setWatched] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("all");
  const [onlyUnwatched, setOnlyUnwatched] = useState(false);
  const [tab, setTab] = useState<"journey" | "all">("journey");
  const syncVersion = useStorySyncVersion();
  useEffect(() => setWatched(new Set(readWatched())), [syncVersion]);
  const topics = useMemo(
    () => [...new Set(cards.map((c) => c.topic))],
    [cards],
  );
  const shown = useMemo(
    () => filterStories(cards, query, topic, onlyUnwatched, watched),
    [cards, query, topic, onlyUnwatched, watched],
  );
  const done = cards.filter((c) => watched.has(c.id)).length;
  const pct = cards.length === 0 ? 0 : Math.round((done / cards.length) * 100);

  return (
    <div className="space-y-5">
      <div className="space-y-2 rounded-xl border border-border bg-surface p-4">
        <p className="font-semibold" data-testid="stories-progress">
          {done} of {cards.length} stories watched
        </p>
        <div
          role="progressbar"
          aria-label="Stories watched"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2"
        >
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      <div role="tablist" aria-label="How to browse" className="flex gap-2">
        {(["journey", "all"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-11 rounded-md border px-4 font-semibold ${tab === t ? "border-accent bg-accent text-white" : "border-border bg-surface"}`}
          >
            {t === "journey" ? "Guided journey" : "All stories"}
          </button>
        ))}
      </div>
      {tab === "journey" ? (
        <Journey cards={cards} watched={watched} />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grow space-y-1 text-sm font-medium sm:max-w-sm">
              Find a story
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="queue, tortoise, roads…"
                className="block min-h-11 w-full rounded-md border border-border bg-bg px-3 text-base"
              />
            </label>
            <label className="space-y-1 text-sm font-medium">
              Topic
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="block min-h-11 rounded-md border border-border bg-bg px-3 text-base"
              >
                <option value="all">All topics</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={onlyUnwatched}
                onChange={(e) => setOnlyUnwatched(e.target.checked)}
                className="size-4"
              />
              Only stories I have not watched
            </label>
          </div>
          <p
            className="text-sm text-muted"
            role="status"
            data-testid="stories-count"
          >
            {shown.length} {shown.length === 1 ? "story" : "stories"}
          </p>
          {shown.length === 0 ? (
            <p className="text-muted">
              No story matches. Try fewer words or another topic.
            </p>
          ) : (
            <ul
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
              data-testid="stories-list"
            >
              {shown.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/algorithms/${c.id}`}
                    className="flex h-full flex-col gap-1 rounded-xl border border-border bg-surface p-4 hover:border-accent"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="font-bold">
                        <span aria-hidden="true">{c.emoji} </span>
                        {c.title}
                      </span>
                      {watched.has(c.id) && (
                        <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-success">
                          ✓ Watched
                        </span>
                      )}
                    </span>
                    <span className="text-sm text-muted">
                      {c.hook.length > 130
                        ? `${c.hook.slice(0, 127).trimEnd()}…`
                        : c.hook}
                    </span>
                    <span className="mt-auto pt-2 text-xs text-muted">
                      {c.algorithm} · {c.topic} · {c.level.toLowerCase()}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
