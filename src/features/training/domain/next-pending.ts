/**
 * The position of the next exercise to do after `from`, looking forward and then from the start (NEXT-02);
 * null when no other one is pending (NEXT-03).
 */
export function nextPending(pending: readonly boolean[], from: number): number | null {
  for (let step = 1; step < pending.length; step += 1) {
    const index = (from + step) % pending.length;
    if (pending[index]) return index;
  }
  return null;
}
