import { dayNumber, integerTicks, niceScale, scaleLinear } from '@/components/charts/scale';

describe('niceScale (EVO-21)', () => {
  it('covers the data with round ticks', () => {
    const scale = niceScale(3.2, 12.25);
    expect(scale.ticks).toEqual([0, 5, 10, 15]);
    expect(scale.min).toBe(0);
    expect(scale.max).toBe(15);
  });

  it('keeps the ticks ascending, evenly spaced and covering min and max', () => {
    for (const [min, max] of [[70.2, 74.9], [0.01, 0.07], [1200, 98000], [-8.4, 3.1]]) {
      const { ticks } = niceScale(min, max);
      expect(ticks[0]).toBeLessThanOrEqual(min);
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(max);
      const steps = ticks.slice(1).map((tick, i) => Number((tick - ticks[i]).toFixed(6)));
      expect(new Set(steps).size).toBe(1);
      expect(steps[0]).toBeGreaterThan(0);
    }
  });

  it('gives a flat series (min equal to max) a margin around the value', () => {
    const scale = niceScale(72, 72);
    expect(scale.min).toBeLessThan(72);
    expect(scale.max).toBeGreaterThan(72);
    expect(scale.ticks.length).toBeGreaterThanOrEqual(2);
  });

  it('reads all zeros (and a single zero) as 0 to 1', () => {
    expect(niceScale(0, 0).min).toBe(0);
    expect(niceScale(0, 0).max).toBe(1);
    expect(niceScale(0, 0).ticks.length).toBeGreaterThanOrEqual(2);
  });

  it('handles negatives: the axis crosses below zero and stays ascending', () => {
    const { min, max, ticks } = niceScale(-8.4, -2);
    expect(min).toBeLessThanOrEqual(-8.4);
    expect(max).toBeGreaterThanOrEqual(-2);
    expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
    expect(niceScale(-5, -5).min).toBeLessThan(-5);
  });

  it('keeps decimals free of floating noise', () => {
    expect(niceScale(0.1, 0.35).ticks).toEqual([0, 0.2, 0.4]);
  });
});

describe('scaleLinear', () => {
  it('maps the ends and the middle, and inverted ranges (y axis)', () => {
    expect(scaleLinear(0, 0, 10, 100, 200)).toBe(100);
    expect(scaleLinear(10, 0, 10, 100, 200)).toBe(200);
    expect(scaleLinear(5, 0, 10, 100, 200)).toBe(150);
    expect(scaleLinear(5, 0, 10, 200, 0)).toBe(100);
  });

  it('maps an empty domain (single point) to the middle of the range', () => {
    expect(scaleLinear(3, 3, 3, 0, 100)).toBe(50);
  });
});

describe('dayNumber', () => {
  it('counts calendar days, so dates are spaced by time', () => {
    expect(dayNumber('2026-12-02') - dayNumber('2026-12-01')).toBe(1);
    expect(dayNumber('2026-03-01') - dayNumber('2026-02-01')).toBe(28);
    expect(dayNumber('2026-12-01T10:00:00') - dayNumber('2026-12-01')).toBe(0);
  });
});

describe('integerTicks (ECL-01, ECL-05)', () => {
  it('gives whole-number ticks covering the data, three marks for a round range', () => {
    expect(integerTicks(0, 100).ticks).toEqual([0, 50, 100]);
    expect(integerTicks(0, 40).ticks).toEqual([0, 20, 40]);
    const odd = integerTicks(0, 128.4);
    expect(odd.ticks.every(Number.isInteger)).toBe(true);
    expect(odd.min).toBe(0);
    expect(odd.max).toBeGreaterThanOrEqual(129);
  });

  it('never gives a decimal tick for a small range: 0 to 0.4 reads 0, 1 and all zeros read 0, 1', () => {
    expect(integerTicks(0, 0.4).ticks).toEqual([0, 1]);
    expect(integerTicks(0, 0).ticks).toEqual([0, 1]);
    expect(integerTicks(1, 2, 4).ticks.every(Number.isInteger)).toBe(true);
  });

  it('keeps the ticks ascending and covering min and max', () => {
    for (const [min, max] of [[0, 7], [0, 31.5], [0, 1250], [3, 9]]) {
      const { ticks } = integerTicks(min, max);
      expect(ticks[0]).toBeLessThanOrEqual(min);
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(max);
      expect(ticks.every(Number.isInteger)).toBe(true);
      expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
    }
  });
});
