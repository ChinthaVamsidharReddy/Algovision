"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { listShares, publishShare, revokeShare, shareUrl, type PublishInput, type ShareView } from "@/lib/profile";
import { useAuthClient } from "./auth/auth-provider";

type Subject = Omit<PublishInput, "showName">;

/** Creates, updates and stops a public link for one certificate. Needs the signed-in learner; the server checks the certificate was earned. */
export function ShareLink({ subject, prepare }: { subject: Subject; prepare?: () => Promise<unknown> }) {
  const client = useAuthClient();
  const [share, setShare] = useState<ShareView | null | undefined>(undefined); // undefined = loading
  const [showName, setShowName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      const mine = (await listShares(client)).find((s) => s.kind === subject.kind && s.ref === subject.ref) ?? null;
      setShare(mine);
      if (mine) setShowName(mine.showName);
    } catch (e) {
      setShare(null);
      setError(e instanceof ApiError && e.transient ? "Could not reach the server. Try again in a moment." : "Could not load your public link.");
    }
  }, [client, subject.kind, subject.ref]);
  useEffect(() => void load(), [load]);

  async function publish() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      // Make sure the account knows about the latest progress before it is asked to vouch for it.
      if (prepare) await prepare();
      const saved = await publishShare(client, { ...subject, showName });
      setShare(saved);
      setNotice(share ? "Link updated." : "Link created. Anyone who has it can see this certificate.");
    } catch (e) {
      setError(
        e instanceof ApiError && e.problem?.code === "NOT_EARNED"
          ? "Your account does not show this certificate as earned yet. Open the algorithms or stories again while signed in, then try once more."
          : e instanceof ApiError
            ? e.message
            : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!share || busy) return;
    setBusy(true);
    setError(null);
    try {
      await revokeShare(client, share.token);
      setShare(null);
      setNotice("Sharing stopped. The old link no longer works.");
    } catch {
      setError("Could not stop sharing. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(shareUrl(window.location.origin, share.token));
      setNotice("Link copied.");
    } catch {
      setNotice("Select the link and copy it.");
    }
  }

  const url = share && typeof window !== "undefined" ? shareUrl(window.location.origin, share.token) : "";
  const changed = share !== null && share !== undefined && share.showName !== showName;

  return (
    <section aria-labelledby="link-title" data-testid="share-link" className="space-y-3 rounded-xl border border-border bg-surface p-4 print:hidden">
      <h2 id="link-title" className="text-lg font-bold">
        Public link
      </h2>
      {share === undefined ? (
        <p role="status" className="text-muted">
          Checking…
        </p>
      ) : (
        <>
          <p className="text-sm text-muted">
            Create a link anyone can open to see this certificate, with no sign-in. It shows the title, what you completed and the date. It never shows your email, date
            of birth or college.
          </p>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} data-testid="share-link-name" className="size-5" />
            Show my name on the public page
          </label>
          {share && (
            <div className="space-y-2">
              <label htmlFor="share-link-url" className="block text-sm font-semibold">
                Your link
              </label>
              <div className="flex flex-wrap gap-2">
                <input id="share-link-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} data-testid="share-link-url" className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-bg px-3 text-sm" />
                <button type="button" onClick={() => void copy()} data-testid="share-link-copy" className="min-h-11 rounded-lg border border-border px-4 font-semibold hover:bg-surface-2">
                  Copy
                </button>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            {(!share || changed) && (
              <button type="button" disabled={busy} onClick={() => void publish()} data-testid="share-link-create" className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-accent-fg disabled:opacity-60">
                {busy ? "Please wait…" : share ? "Update link" : "Create public link"}
              </button>
            )}
            {share && (
              <button type="button" disabled={busy} onClick={() => void stop()} data-testid="share-link-stop" className="min-h-11 rounded-lg border border-danger px-5 font-semibold text-danger hover:bg-surface-2 disabled:opacity-60">
                Stop sharing
              </button>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}{" "}
          {share === null && (
            <button type="button" onClick={() => void load()} className="underline">
              Retry
            </button>
          )}
        </p>
      )}
      <p role="status" aria-live="polite" className="min-h-5 text-sm font-medium text-success">
        {notice}
      </p>
    </section>
  );
}
