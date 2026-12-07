export type NiceScale = { min: number; max: number; ticks: number[] };

/** Rounds `range` to 1, 2, 5 or 10 times a power of ten (`round` picks the nearest, otherwise the next above). */
function niceNumber(range: number, round: boolean): number {
  const exponent = Math.floor(Math.log10(range));
  const fraction = range / 10 ** exponent;
  const thresholds = round ? [1.5, 3, 7] : [1, 2, 5];
  const index = thresholds.findIndex((limit) => (round ? fraction < limit : fraction <= limit));
  return [1, 2, 5, 10][index === -1 ? 3 : index] * 10 ** exponent;
}

/**
 * A readable axis around `[min, max]`: ticks at round steps that cover the data. A flat series (min equal
 * to max, a single point) gets a margin so the axis is never empty; all zeros reads `0..1`.
 */
export function niceScale(min: number, max: number, tickCount = 4): NiceScale {
  let low = Math.min(min, max);
  let high = Math.max(min, max);
  if (low === high) {
    if (low === 0) high = 1;
    else {
      const margin = Math.abs(low) * 0.1;
      low -= margin;
      high += margin;
    }
  }
  const step = niceNumber(niceNumber(high - low, false) / (tickCount - 1), true);
  const start = Math.floor(low / step) * step;
  const end = Math.ceil(high / step) * step;
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  const count = Math.round((end - start) / step);
  const ticks = Array.from({ length: count + 1 }, (_, i) => Number((start + i * step).toFixed(decimals)));
  return { min: ticks[0], max: ticks[ticks.length - 1], ticks };
}

/**
 * Ticks that are whole numbers (loads and totals, ECL-01): the nice scale when its step is a whole number,
 * otherwise every integer from the floor of `min` to the ceiling of `max`, which is a short list then.
 */
export function integerTicks(min: number, max: number, count = 3): NiceScale {
  const low = Math.floor(Math.min(min, max));
  const high = Math.max(Math.ceil(Math.max(min, max)), low + 1);
  const scale = niceScale(low, high, count);
  if (scale.ticks.every(Number.isInteger)) return scale;
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  return { min: low, max: high, ticks };
}

/** Maps `value` from `[d0, d1]` to `[r0, r1]`; an empty domain maps to the middle of the range. */
export function scaleLinear(value: number, d0: number, d1: number, r0: number, r1: number): number {
  if (d0 === d1) return (r0 + r1) / 2;
  return r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);
}

/** Whole days since the epoch of a `YYYY-MM-DD` text, so dates sit on the axis by time and not by index. */
export function dayNumber(iso: string): number {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}
