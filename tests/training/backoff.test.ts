import { delayFor } from '@/features/training/outbox/backoff';

describe('delayFor (TRAIN-28)', () => {
  it('TRAIN-28: waits 5 s, 15 s, 45 s, 2 min and 5 min for attempts 0 to 4', () => {
    expect([0, 1, 2, 3, 4].map(delayFor)).toEqual([5_000, 15_000, 45_000, 120_000, 300_000]);
  });

  it('TRAIN-28: stays at 5 min from the fifth attempt on', () => {
    expect(delayFor(5)).toBe(300_000);
    expect(delayFor(6)).toBe(300_000);
    expect(delayFor(1_000_000)).toBe(300_000);
  });

  it('falls back to 5 s for a negative or non-integer count', () => {
    expect(delayFor(-1)).toBe(5_000);
    expect(delayFor(1.5)).toBe(5_000);
    expect(delayFor(Number.NaN)).toBe(5_000);
    expect(delayFor(Number.POSITIVE_INFINITY)).toBe(5_000);
  });
});
