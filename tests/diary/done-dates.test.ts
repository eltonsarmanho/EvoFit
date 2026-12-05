import { doneCount, doneDates } from '@/features/diary/domain/done-dates';
import type { CycleTraining, CycleTrainings } from '@/services/endpoints/diary';

const training = (over: Partial<CycleTraining> = {}): CycleTraining => ({
  template_id: 1,
  name: 'Treino A',
  level: 1,
  frequency: null,
  exercise_count: 5,
  scheduled_count: 3,
  ...over,
});

const cycle = (trainings: CycleTraining[], id = 1): CycleTrainings[number] => ({
  cycle_id: id,
  cycle_name: `Ciclo ${id}`,
  start_date: '2026-12-01',
  end_date: '2026-12-31',
  trainings,
});

const NONE: ReadonlySet<string> = new Set();

describe('DIARY-06: doneDates', () => {
  it('unites has_executions dates of every training of every cycle with the device dates', () => {
    const cycles = [
      cycle([
        training({
          scheduled_dates: [
            { date: '2026-12-02', has_executions: true },
            { date: '2026-12-04', has_executions: false },
          ],
        }),
        training({ template_id: 2, scheduled_dates: [{ date: '2026-12-03', has_executions: true }] }),
      ]),
      cycle([training({ scheduled_dates: [{ date: '2026-12-09', has_executions: true }] })], 2),
    ];
    const result = doneDates(cycles, new Set(['2026-12-05']));
    expect([...(result ?? [])].sort()).toEqual(['2026-12-02', '2026-12-03', '2026-12-05', '2026-12-09']);
    expect(result?.has('2026-12-04')).toBe(false);
  });
});

describe('DIARY-13, DIARY-29: doneDates without scheduled_dates', () => {
  it('is null for a null or undefined cycle list', () => {
    expect(doneDates(null, new Set(['2026-12-05']))).toBeNull();
    expect(doneDates(undefined, NONE)).toBeNull();
  });

  it('is null when no training carries scheduled_dates (older backend), even with device dates', () => {
    expect(doneDates([cycle([training(), training({ template_id: 2 })])], new Set(['2026-12-05']))).toBeNull();
  });

  it('is null for an empty cycle list', () => {
    expect(doneDates([], NONE)).toBeNull();
  });

  it('with scheduled_dates present but empty, returns only the device dates', () => {
    const result = doneDates([cycle([training({ scheduled_dates: [] })])], new Set(['2026-12-05']));
    expect([...(result ?? [])]).toEqual(['2026-12-05']);
  });

  it('with an empty scheduled_dates and no device dates, returns an empty set, not null', () => {
    expect(doneDates([cycle([training({ scheduled_dates: [] })])], NONE)).toEqual(new Set());
  });
});

describe('DIARY-28: doneCount', () => {
  const t = training({
    scheduled_dates: [
      { date: '2026-12-02', has_executions: true },
      { date: '2026-12-04', has_executions: false },
      { date: '2026-12-09', has_executions: false },
    ],
  });

  it('counts the server-concluded dates', () => {
    expect(doneCount(t, NONE)).toBe(1);
  });

  it('counts a date concluded on the device once, even when the server also has it', () => {
    expect(doneCount(t, new Set(['2026-12-04', '2026-12-02']))).toBe(2);
  });

  it('ignores device dates that are not scheduled for the training', () => {
    expect(doneCount(t, new Set(['2026-12-20']))).toBe(1);
  });

  it('is 0 without scheduled_dates', () => {
    expect(doneCount(training(), new Set(['2026-12-02']))).toBe(0);
  });
});
