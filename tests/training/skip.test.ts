import { nextPending } from '@/features/training/domain/next-pending';
import { buildSkipPayload, SKIP_REASON_LABELS, SKIP_REASONS, skippedLabel } from '@/features/training/domain/skip';

describe('skip reasons (SKIP-01, SKIP-03)', () => {
  it('offers the four reasons of the spec, in order', () => {
    expect(SKIP_REASONS.map((code) => [code, SKIP_REASON_LABELS[code]])).toEqual([
      ['no_time', 'Sem tempo'],
      ['equipment_busy', 'Aparelho ocupado'],
      ['pain', 'Dor'],
      ['other', 'Outro'],
    ]);
  });

  it('names a skipped exercise with the reason, or alone without a known one', () => {
    expect(skippedLabel('pain')).toBe('Não feito · Dor');
    expect([skippedLabel(''), skippedLabel(null), skippedLabel('x')]).toEqual(['Não feito', 'Não feito', 'Não feito']);
  });

  it('sends a skipped record with no load and no set', () => {
    expect(buildSkipPayload(10, 3, 'no_time')).toEqual({
      schedule_id: 10,
      exercise_id: 3,
      actual_weight: '',
      sets_completed: 0,
      reps_completed: null,
      notes: null,
      status: 'skipped',
      skip_reason: 'no_time',
    });
    expect(buildSkipPayload(10, 3, null).skip_reason).toBeNull();
  });
});

describe('nextPending (NEXT-02, NEXT-03)', () => {
  it('skips the concluded ones: from 1, with 2 done, goes to 3', () => {
    expect(nextPending([false, false, true, true, true], 0)).toBe(2);
  });

  it('wraps to the first pending one from the end', () => {
    expect(nextPending([false, true, false], 2)).toBe(1);
  });

  it('is null when no other exercise is pending', () => {
    expect(nextPending([false, false, false], 1)).toBeNull();
    expect(nextPending([true], 0)).toBeNull();
  });
});
