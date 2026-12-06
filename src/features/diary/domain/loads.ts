const NUMBER = /\d+(?:[.,]\d+)?/g;
// The formats the app registers: a pyramid `"10-20-30kg"` or a single value `"40"`, `"42,5"`, with or without `kg`.
const KNOWN_FORMAT = /^\d+(?:[.,]\d+)?(?:-\d+(?:[.,]\d+)?)*(?:\s*kg)?$/i;

/**
 * Highest number of an `actual_weight` in a known format (`"40-45kg"`, `"42,5kg"`, `"40"`); empty or any other
 * text, such as `"3x12"` (3 sets of 12 reps), is `null` and gets no variation (DIARY-32).
 */
export function topLoad(actualWeight: string | null | undefined): number | null {
  const text = (actualWeight ?? '').trim();
  if (!KNOWN_FORMAT.test(text)) return null;
  return Math.max(...text.match(NUMBER)!.map((part) => Number(part.replace(',', '.'))));
}

/** `+2,5 kg`, `−5 kg` (U+2212) or `igual`, decimal comma; `null` when a side has no number (DIARY-32). */
export function formatVariation(previous: number | null, current: number | null): string | null {
  if (previous === null || current === null) return null;
  const diff = Number((current - previous).toFixed(1));
  if (diff === 0) return 'igual';
  const text = String(Math.abs(diff)).replace('.', ',');
  return `${diff > 0 ? '+' : '−'}${text} kg`;
}

/** Empty is bodyweight; any other text is shown as it came (DIARY-16). */
export function describeLoad(actualWeight: string | null | undefined): string {
  return actualWeight === null || actualWeight === undefined || actualWeight.trim() === ''
    ? 'Peso corporal'
    : actualWeight;
}
