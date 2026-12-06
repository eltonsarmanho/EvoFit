/** `1.234,5`: decimal comma, dot as thousands separator, U+2212 for a negative; `-0` never prints a sign (EVO pt-BR). */
export function formatNumber(value: number, digits = 1): string {
  const fixed = Math.abs(value).toFixed(digits);
  const [integer, decimals] = fixed.split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const isZero = Number(fixed) === 0;
  return `${value < 0 && !isZero ? '−' : ''}${grouped}${decimals ? `,${decimals}` : ''}`;
}

/** `dd/mm` or `dd/mm/aaaa` from a `YYYY-MM-DD` text, without a `Date` so no timezone shifts the day. */
export function formatDate(iso: string, withYear = false): string {
  const [year, month, day] = iso.slice(0, 10).split('-');
  return withYear ? `${day}/${month}/${year}` : `${day}/${month}`;
}
