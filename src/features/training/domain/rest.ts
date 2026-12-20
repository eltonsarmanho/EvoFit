/** The old way: `<n>seg` anywhere in the text. */
const SECONDS_ANYWHERE = /(\d+)\s*seg/i;
/** The rest of the labeled format ("Descanso: 60s") and of the counted one ("2min de Descanso"). */
const LABELED = /(?:^|\|)\s*Descanso\s*:\s*([^|]*)/i;
const COUNTED = /([^,|]+?)\s+de\s+Descanso/i;
/** A part of the text that is only a time with its unit ("60s"), which the editor writes without a label. */
const LONE = /^\d+\s*(?:seg\w*|s|min\w*)$/i;
/** One time: a bare number is seconds, as the website reads it. */
const TIME = /^(\d+)\s*(s|seg|segs|segundos?|min|minutos?)?$/i;

/** `60s`, `90seg`, `2 min`, `90`, or a range of them (the larger one); null for anything else. */
function toSeconds(text: string): number | null {
  const parts = text.trim().split(/\s*(?:-|\ba\b)\s*/i);
  const times = parts.map((part) => TIME.exec(part.trim()));
  if (times.some((time) => time === null)) return null;
  return Math.max(...times.map((time) => Number(time![1]) * (/^min/i.test(time![2] ?? '') ? 60 : 1)));
}

/**
 * Rest time in seconds from `details`, as the server writes it: "45seg de Descanso", "Descanso: 60s" of the AI
 * plans, "2 min". Null when absent or zero (TRAIN-44). The sets and the repetitions are never read as a rest.
 */
export function parseRestSeconds(details: string | null): number | null {
  if (!details) return null;
  const lone = details.split(/[|,]/).map((part) => part.trim()).find((part) => LONE.test(part));
  const named = LABELED.exec(details)?.[1] ?? COUNTED.exec(details)?.[1] ?? lone;
  const seconds = named !== undefined ? toSeconds(named) : Number(SECONDS_ANYWHERE.exec(details)?.[1] ?? 0);
  return seconds !== null && seconds > 0 ? seconds : null;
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
