"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { brand } from "../../brand.config";
import { ApiError } from "@/lib/api";
import { getPublicCertificate, isToken, type PublicCertificate } from "@/lib/profile";
import { Logo } from "./brand/logo";

type State = { kind: "loading" } | { kind: "missing" } | { kind: "error" } | { kind: "ready"; cert: PublicCertificate };

/** What a visitor sees at a public certificate link. No sign-in, nothing but what the learner chose to publish. */
export function SharedCertificate() {
  const token = useSearchParams().get("c");
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    if (!isToken(token)) return setState({ kind: "missing" });
    setState({ kind: "loading" });
    try {
      setState({ kind: "ready", cert: await getPublicCertificate(token) });
    } catch (e) {
      setState(e instanceof ApiError && e.status === 404 ? { kind: "missing" } : { kind: "error" });
    }
  }, [token]);
  useEffect(() => void load(), [load]);

  if (state.kind === "loading") {
    return (
      <div role="status" aria-live="polite" className="mx-auto h-72 max-w-2xl animate-pulse rounded-2xl bg-surface-2">
        <span className="sr-only">Loading the certificate…</span>
      </div>
    );
  }
  if (state.kind === "missing") {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-xl border border-border bg-surface p-6 text-center">
        <h1 className="text-2xl font-bold">This link is not available</h1>
        <p className="text-muted">The certificate may have been removed by its owner, or the link is not complete.</p>
        <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 font-semibold text-accent-fg">
          Visit {brand.name}
        </Link>
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div role="alert" className="mx-auto max-w-md space-y-3 rounded-xl border border-danger p-6 text-center">
        <p className="font-medium text-danger">We could not load this certificate. The server may be waking up.</p>
        <button type="button" onClick={() => void load()} className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-accent-fg">
          Try again
        </button>
      </div>
    );
  }
  const c = state.cert;
  const date = new Date(`${c.completedOn}T12:00:00`).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" });
  return (
    <article className="mx-auto max-w-2xl space-y-4 rounded-2xl border-4 border-accent bg-surface p-8 text-center" aria-labelledby="cert-title">
      <div className="flex items-center justify-center gap-2 text-lg font-bold">
        <Logo size={32} />
        {brand.name}
      </div>
      <p className="text-sm font-semibold uppercase tracking-wide text-muted">{c.kind === "JOURNEY" ? "Story Journey" : "Learning path"}</p>
      <h1 id="cert-title" className="text-3xl font-extrabold tracking-tight" data-testid="shared-title">
        {c.title}
      </h1>
      <p className="text-xl font-semibold" data-testid="shared-name">
        {c.name ?? `An ${brand.name} learner`}
      </p>
      <ul className="space-y-1 text-muted">
        {c.details.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <p className="text-muted">{date}</p>
      <p className="mx-auto max-w-md text-xs text-muted">Shared by the learner. It records study on {brand.name} only and is not an official qualification.</p>
      <Link href="/" className="inline-flex min-h-11 items-center rounded-lg border border-border px-5 font-semibold hover:bg-surface-2">
        Learn with {brand.name}
      </Link>
    </article>
  );
}
