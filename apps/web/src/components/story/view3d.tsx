"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { isLowEnd } from "../scene3d/low-end";

/** The 3D picture is loaded only when somebody opens a 3D story, so three.js never weighs on other pages. */
export const SceneCanvas = dynamic(() => import("../scene3d/queue-scene3d"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-muted" role="status">
      Setting up the scene…
    </div>
  ),
});
export const SCENE_W = 640;
export const SCENE_H = 300;
const VIEW_KEY = "av-story-view";

/** Can this browser draw 3D? Decided once the page is on screen (never on the server). */
export function useWebgl(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let yes = false;
    try {
      if (typeof WebGLRenderingContext !== "undefined") {
        const c = document.createElement("canvas");
        yes = !!(c.getContext("webgl2") || c.getContext("webgl"));
      }
    } catch {
      yes = false;
    }
    setOk(yes);
  }, []);
  return ok;
}

/** The learner's choice between the 3D and the classic picture, remembered on this device. */
export function useView(): ["3d" | "classic", (v: "3d" | "classic") => void] {
  const [view, setView] = useState<"3d" | "classic">("3d");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      if (saved === "classic" || (saved === null && isLowEnd())) setView("classic"); // a weak device starts light, the learner can still switch to 3D
    } catch {
      /* storage blocked: the default stays */
    }
  }, []);
  return [
    view,
    (v) => {
      setView(v);
      try {
        localStorage.setItem(VIEW_KEY, v);
      } catch {
        /* ignore */
      }
    },
  ];
}

/** The 3D / Classic switch shown beside "Hide the story". */
export function ViewToggle({ real, onChange }: { real: boolean; onChange: (v: "3d" | "classic") => void }) {
  return (
    <button type="button" onClick={() => onChange(real ? "classic" : "3d")} aria-pressed={real} className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-2" data-testid="story-view-toggle">
      {real ? "Classic view" : "3D view"}
    </button>
  );
}
