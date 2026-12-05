import { addDaysIso, formatAge, formatBrDate, localIsoDate } from '@/features/training/domain/dates';

describe('TRAIN-52, TRAIN-55, TRAIN-58: date helpers', () => {
  it('localIsoDate uses the local calendar day, not UTC', () => {
    expect(localIsoDate(new Date(2026, 11, 4, 23, 59, 59))).toBe('2026-12-04');
    expect(localIsoDate(new Date(2026, 11, 5, 0, 0, 1))).toBe('2026-12-05');
  });

  it('addDaysIso crosses month and year ends', () => {
    expect(addDaysIso('2026-12-04', 1)).toBe('2026-12-05');
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('formatBrDate writes dd/mm/aaaa', () => {
    expect(formatBrDate('2026-12-04')).toBe('04/12/2026');
  });

  it.each([
    [10_000, 'menos de 1 min'],
    [5 * 60_000, '5 min'],
    [3 * 3_600_000, '3 h'],
    [24 * 3_600_000, '1 dia'],
    [3 * 24 * 3_600_000, '3 dias'],
  ])('formatAge(%i ms) is "%s"', (ms, text) => {
    expect(formatAge(ms)).toBe(text);
  });
});
