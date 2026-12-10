/**
 * The prescription line as the student reads it: the "Obs:" label of the observation is left out (SETLAY-20).
 * Only a label that starts a segment goes, so a "Obs:" inside a sentence stays, and a segment left empty is dropped.
 * Reading the rest time (`parseRestSeconds`) still uses the original text (SETLAY-21).
 */
export function describeDetails(details: string): string {
  return details
    .split('|')
    .map((segment) => segment.trim().replace(/^obs:\s*/i, ''))
    .filter(Boolean)
    .join(' | ');
}
