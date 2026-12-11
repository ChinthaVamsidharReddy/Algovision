"use client";

import { useEffect } from "react";
import { rememberVisit } from "@/lib/last-visit";

/** Renders nothing: notes that this algorithm was the last one opened, for the Continue card on Home. */
export function LastVisitRecorder({ id }: { id: string }) {
  useEffect(() => rememberVisit(id), [id]);
  return null;
}
