const REST_PATTERN = /(\d+)\s*seg/i;

/** Rest time in seconds from the `<n>seg` segment of `details`; null when absent or zero (TRAIN-44). */
export function parseRestSeconds(details: string | null): number | null {
  if (!details) return null;
  const match = REST_PATTERN.exec(details);
  if (!match) return null;
  const seconds = Number(match[1]);
  return seconds > 0 ? seconds : null;
}

/** What "+15 s" adds, and the most a rest may have left after it (SETROW-31). */
export const EXTRA_REST_SECONDS = 15;
export const MAX_REST_SECONDS = 600;

const pad = (value: number) => String(value).padStart(2, '0');

/** `72` becomes `01:12` (SETROW-30). */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** `72` becomes `1 minuto e 12 segundos`, for the screen reader (SETROW-34). */
export function spokenTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  const parts = [
    minutes > 0 ? `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}` : null,
    rest > 0 || minutes === 0 ? `${rest} ${rest === 1 ? 'segundo' : 'segundos'}` : null,
  ];
  return parts.filter(Boolean).join(' e ');
}
