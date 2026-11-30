"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export interface StoryPick {
  id: string;
  title: string;
  emoji: string;
  hook: string;
}

/** The same story all day long, a new one tomorrow: the day number picks one, so everyone sees the same pick on the same date. */
export function pickStory(stories: readonly StoryPick[], day: number): StoryPick | null {
  if (stories.length === 0) return null;
  return stories[((day % stories.length) + stories.length) % stories.length] ?? null;
}

export function StoryOfTheDay({ stories }: { stories: readonly StoryPick[] }) {
  const [pick, setPick] = useState<StoryPick | null>(null);
  useEffect(() => {
    setPick(pickStory(stories, Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)));
  }, [stories]);
  if (!pick) return null;
  const short = pick.hook.length > 170 ? `${pick.hook.slice(0, 167).trimEnd()}…` : pick.hook;
  return (
    <section aria-labelledby="sotd" data-testid="story-of-the-day" className="lp-reveal rounded-2xl border border-border bg-surface p-5">
      <p className="text-xs font-bold uppercase tracking-wide text-accent">Story of the day</p>
      <h2 id="sotd" className="mt-1 text-xl font-extrabold">
        <span aria-hidden="true">{pick.emoji} </span>
        {pick.title}
      </h2>
      <p className="mt-1 text-muted">{short}</p>
      <Link href={`/algorithms/${pick.id}`} className="mt-3 inline-block font-semibold text-accent underline">
        Watch this story in 3D
      </Link>
    </section>
  );
}
