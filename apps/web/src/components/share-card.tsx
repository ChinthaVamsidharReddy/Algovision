"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CARD_H, CARD_W, drawShareCard, shareCardSpec, type ShareCardInput } from "@/lib/share-card";

/**
 * A picture of the achievement to keep or post. It is drawn here in the browser: nothing is uploaded, and the
 * learner's name goes on it only when they tick the box.
 */
export function ShareCard({
  kicker,
  headline,
  details,
  day,
  name,
  fileName,
}: Omit<ShareCardInput, "name"> & { name: string; fileName: string }) {
  const [withName, setWithName] = useState(false);
  const [message, setMessage] = useState("");
  const [canShare, setCanShare] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const detailsKey = details.join("\n");
  const spec = useMemo(
    () => shareCardSpec({ kicker, headline, details: detailsKey.split("\n"), day, name: withName ? name : undefined }),
    [kicker, headline, detailsKey, day, name, withName],
  );
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (c) drawShareCard(c, spec);
  }, [spec]);
  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function");
  }, []);

  function toBlob(): Promise<Blob | null> {
    return new Promise((resolve) => (canvas.current ? canvas.current.toBlob(resolve, "image/png") : resolve(null)));
  }

  async function download() {
    const blob = await toBlob();
    if (!blob) return setMessage("Could not make the picture in this browser.");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Picture saved.");
  }

  async function share() {
    const blob = await toBlob();
    if (!blob) return setMessage("Could not make the picture in this browser.");
    const file = new File([blob], `${fileName}.png`, { type: "image/png" });
    try {
      if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: spec.headline });
      else await download();
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMessage("Sharing did not work here. Use Save picture instead.");
    }
  }

  return (
    <section aria-labelledby="share-title" data-testid="share-card" className="space-y-3 rounded-xl border border-border bg-surface p-4 print:hidden">
      <h2 id="share-title" className="text-lg font-bold">
        Share your achievement
      </h2>
      <canvas
        ref={canvas}
        width={CARD_W}
        height={CARD_H}
        role="img"
        aria-label={`Share card: ${spec.headline}`}
        data-testid="share-card-canvas"
        className="h-auto w-full rounded-lg border border-border"
      />
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={withName} onChange={(e) => setWithName(e.target.checked)} data-testid="share-card-name" className="size-5" />
        Put my name on the card
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => void download()} data-testid="share-card-download" className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-accent-fg">
          Save picture (PNG)
        </button>
        {canShare ? (
          <button type="button" onClick={() => void share()} data-testid="share-card-share" className="min-h-11 rounded-lg border border-border px-5 font-semibold hover:bg-surface-2">
            Share…
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm">
        {message}
      </p>
      <p className="text-xs text-muted">Made on your device, not uploaded. It records your study on this site only and is not an official qualification.</p>
    </section>
  );
}
