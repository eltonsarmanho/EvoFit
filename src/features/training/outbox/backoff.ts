const STEPS_MS = [5_000, 15_000, 45_000, 120_000, 300_000];

/**
 * Wait before the next try of an item that already failed `attempts` times (TRAIN-28):
 * 5 s, 15 s, 45 s, 2 min, then 5 min for good. Anything that is not a count falls back to 5 s.
 */
export function delayFor(attempts: number): number {
  if (!Number.isInteger(attempts) || attempts < 0) return STEPS_MS[0];
  return STEPS_MS[Math.min(attempts, STEPS_MS.length - 1)];
}
