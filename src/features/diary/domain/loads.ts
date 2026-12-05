const NUMBER = /\d+(?:[.,]\d+)?/g;

/** Highest number of an `actual_weight` such as `"40-45kg"` or `"42,5kg"`; no number is `null` (DIARY-32). */
export function topLoad(actualWeight: string | null | undefined): number | null {
  const numbers = (actualWeight ?? '').match(NUMBER)?.map((part) => Number(part.replace(',', '.')));
  return numbers && numbers.length > 0 ? Math.max(...numbers) : null;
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
