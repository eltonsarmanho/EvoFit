const REST_PATTERN = /(\d+)\s*seg/i;

/** Rest time in seconds from the `<n>seg` segment of `details`; null when absent or zero (TRAIN-44). */
export function parseRestSeconds(details: string | null): number | null {
  if (!details) return null;
  const match = REST_PATTERN.exec(details);
  if (!match) return null;
  const seconds = Number(match[1]);
  return seconds > 0 ? seconds : null;
}
