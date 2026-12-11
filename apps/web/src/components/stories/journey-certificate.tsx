"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { localDay } from "@/lib/activity-log";
import {
  journeyProgress,
  noteJourneyFinished,
  readPassedChapters,
  readWatched,
} from "@/lib/story-progress";
import { RequireAuth } from "../auth/require-auth";
import { useAuth, useAuthClient } from "../auth/auth-provider";
import { useStorySyncVersion } from "@/lib/use-story-sync-version";
import { PrintButton } from "../print-button";
import { ShareCard } from "../share-card";
import { ShareLink } from "../share-link";
import { JOURNEY_REF } from "@/lib/profile";
import { syncStories } from "@/lib/story-sync";

export function JourneyCertificate({
  storyIds,
  topics,
}: {
  storyIds: readonly string[];
  topics: readonly string[];
}) {
  return (
    <RequireAuth returnTo="/stories/certificate" what="your certificate">
      <Inner storyIds={storyIds} topics={topics} />
    </RequireAuth>
  );
}

function Inner({
  storyIds,
  topics,
}: {
  storyIds: readonly string[];
  topics: readonly string[];
}) {
  const auth = useAuth();
  const client = useAuthClient();
  const [seen, setSeen] = useState<{
    watched: string[];
    passed: string[];
  } | null>(null);
  const [finished, setFinished] = useState<string | null>(null);
  const syncVersion = useStorySyncVersion();
  useEffect(
    () => setSeen({ watched: readWatched(), passed: readPassedChapters() }),
    [syncVersion],
  );
  const p = useMemo(
    () =>
      seen
        ? journeyProgress(storyIds, topics, seen.watched, seen.passed)
        : null,
    [seen, storyIds, topics],
  );
  useEffect(() => {
    if (p?.done) setFinished(noteJourneyFinished(localDay(new Date())));
  }, [p?.done, syncVersion]);
  const name = auth.status === "authenticated" ? auth.user.fullName : "";

  if (!p)
    return (
      <div role="status" className="h-40 animate-pulse rounded-xl bg-surface-2">
        <span className="sr-only">Loading your progress…</span>
      </div>
    );
  if (!p.done) {
    return (
      <div
        className="mx-auto max-w-xl space-y-4 rounded-xl border border-border bg-surface p-6"
        data-testid="journey-certificate-locked"
      >
        <h1 className="text-2xl font-bold">Certificate not earned yet</h1>
        <p className="text-muted">
          Watch every story to the end and pass every chapter quiz to earn the
          story journey certificate.
        </p>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            Stories watched: {p.watched} of {p.totalStories}
          </li>
          <li>
            Chapter quizzes passed: {p.passed} of {p.totalChapters}
          </li>
        </ul>
        <Link
          href="/stories"
          className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 font-semibold text-accent-fg"
        >
          Back to the journey
        </Link>
      </div>
    );
  }
  const date = finished
    ? new Date(`${finished}T12:00:00`).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/stories" className="font-medium text-accent underline">
          Back to the journey
        </Link>
        <PrintButton />
      </div>
      <article
        aria-labelledby="jcert-title"
        data-testid="journey-certificate"
        className="space-y-4 rounded-xl border-4 border-double border-border bg-surface p-8 text-center print:border-black print:bg-white print:text-black"
      >
        <p className="text-sm font-semibold uppercase tracking-widest text-muted print:text-black">
          AlgoMigo
        </p>
        <h1 id="jcert-title" className="text-3xl font-bold">
          Certificate of completion
        </h1>
        <p>This certifies that</p>
        <p
          className="text-2xl font-bold"
          data-testid="journey-certificate-name"
        >
          {name}
        </p>
        <p>has completed the</p>
        <p className="text-2xl font-bold">Story Journey</p>
        <p className="text-muted print:text-black">
          Watched all {p.totalStories} algorithm stories and passed the quizzes
          of all {p.totalChapters} chapters.
        </p>
        <p data-testid="journey-certificate-date">Completed on {date}</p>
        <p className="text-xs text-muted print:text-black">
          This is a record of study on AlgoMigo. It is not an accredited
          qualification.
        </p>
      </article>
      {finished ? (
        <ShareCard
          kicker="Story Journey"
          headline="I finished the AlgoMigo Story Journey"
          details={[
            `${p.totalStories} algorithm stories watched`,
            `${p.totalChapters} chapter quizzes passed`,
          ]}
          day={finished}
          name={name}
          fileName="algomigo-story-journey"
        />
      ) : null}
      {finished ? (
        <ShareLink
          subject={{
            kind: "JOURNEY",
            ref: JOURNEY_REF,
            title: "I finished the AlgoMigo Story Journey",
            details: [`${p.totalStories} algorithm stories watched`, `${p.totalChapters} chapter quizzes passed`],
            completedOn: finished,
          }}
          prepare={() => syncStories(client)}
        />
      ) : null}
    </div>
  );
}
