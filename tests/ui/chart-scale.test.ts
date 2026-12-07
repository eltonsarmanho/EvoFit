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
  it.each([
    [0, [0, 1, 2]],
    [0.4, [0, 1, 2]],
    [1, [0, 1, 2]],
    [5, [0, 3, 6]],
    [40, [0, 20, 40]],
    [45, [0, 25, 50]],
    [100, [0, 50, 100]],
    [450, [0, 250, 500]],
  ])('a maximum of %s reads %j', (max, ticks) => {
    expect(integerTicks(max).ticks).toEqual(ticks);
  });

  it('is always three whole marks, 0, step and twice the step, covering any maximum', () => {
    for (let max = 0; max <= 5000; max += 0.5) {
      const { min, max: top, ticks } = integerTicks(max);
      expect([min, ticks.length, ticks[0], ticks[2], top]).toEqual([0, 3, 0, ticks[1] * 2, ticks[2]]);
      expect(Number.isInteger(ticks[1])).toBe(true);
      expect(top).toBeGreaterThanOrEqual(max);
    }
  });
});
