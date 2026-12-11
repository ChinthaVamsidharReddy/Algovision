"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ago, readLastVisit, VISIT_EVENT, type LastVisit } from "@/lib/last-visit";
import { readWatched } from "@/lib/story-progress";
import { useStorySyncVersion } from "@/lib/use-story-sync-version";
import { buildJourney, nextStory, type StoryCard } from "../stories/stories-browser";

export interface AlgorithmRef {
  id: string;
  title: string;
  category: string;
}

/**
 * "Continue where you left off": the algorithm opened last and the next unwatched story of the guided journey.
 * Both come from this device (and the account's synced story progress); a brand-new learner sees nothing here.
 */
export function ContinueCard({ algorithms, stories }: { algorithms: readonly AlgorithmRef[]; stories: readonly StoryCard[] }) {
  const [visit, setVisit] = useState<LastVisit | null>(null);
  const [watched, setWatched] = useState<ReadonlySet<string> | null>(null);
  const version = useStorySyncVersion();
  useEffect(() => {
    const load = () => {
      setVisit(readLastVisit());
      setWatched(new Set(readWatched()));
    };
    load();
    window.addEventListener(VISIT_EVENT, load);
    return () => window.removeEventListener(VISIT_EVENT, load);
  }, [version]);

  const chapters = useMemo(() => buildJourney(stories), [stories]);
  if (watched === null) return null;
  const last = visit ? algorithms.find((a) => a.id === visit.id) : undefined;
  const next = nextStory(chapters, watched);
  // the next story is the same algorithm they just left: say it once
  const nextIsLast = next !== null && last !== undefined && next.story.id === last.id;
  if (!last && !next) return null;
  if (!last && watched.size === 0) return null;
  return (
    <section aria-labelledby="continue" data-testid="continue-card" className="lp-reveal rounded-2xl border border-accent bg-surface p-5">
      <h2 id="continue" className="text-xs font-bold uppercase tracking-wide text-accent">
        Continue where you left off
      </h2>
      <div className="mt-2 flex flex-wrap gap-x-8 gap-y-4">
        {last && visit ? (
          <div className="min-w-48 flex-1">
            <p className="text-lg font-extrabold">{last.title}</p>
            <p className="text-sm text-muted">
              {last.category} · opened {ago(visit.at, new Date())}
            </p>
            <Link href={`/algorithms/${last.id}`} data-testid="continue-last" className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-accent px-4 font-semibold text-white">
              Resume {last.title}
            </Link>
          </div>
        ) : null}
        {next && !nextIsLast ? (
          <div className="min-w-48 flex-1">
            <p className="text-lg font-extrabold">
              <span aria-hidden="true">{next.story.emoji} </span>
              {next.story.title}
            </p>
            <p className="text-sm text-muted">Your next story · chapter {next.chapter}</p>
            <Link
              href={`/algorithms/${next.story.id}`}
              data-testid="continue-next-story"
              className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-border px-4 font-semibold hover:border-accent hover:text-accent"
            >
              Watch it
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
