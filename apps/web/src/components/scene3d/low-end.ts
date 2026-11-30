/** A phone or laptop that is likely to struggle with 3D: few cores, little memory, or the browser asked to save data. */
export function isLowEnd(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.hardwareConcurrency ?? 8) <= 2 || (n.deviceMemory ?? 8) <= 2 || n.connection?.saveData === true;
}

/** Median of the slowest-looking frame times, used to decide whether to lower the quality while running. */
export function slow(samples: readonly number[], limitMs = 42): boolean {
  if (samples.length < 20) return false;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]! > limitMs;
}

