"use client";

import { useEffect, useState } from "react";
import { SYNCED_EVENT } from "./story-progress";

/** A number that goes up whenever account progress was merged in or cleared, so screens can re-read local progress. */
export function useStorySyncVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(SYNCED_EVENT, bump);
    return () => window.removeEventListener(SYNCED_EVENT, bump);
  }, []);
  return version;
}
