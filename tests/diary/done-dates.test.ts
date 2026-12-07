import { doneCount, doneDates, withCalendar } from '@/features/diary/domain/done-dates';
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

const NONE: ReadonlyMap<string, number> = new Map();
/** The device concluded `total` exercises on each date; the trainings here have 5. */
const here = (total: number, ...dates: string[]): ReadonlyMap<string, number> => new Map(dates.map((date) => [date, total]));

describe('DIARY-06: doneDates', () => {
  it('unites the completed dates of every training of every cycle with those completed on the device', () => {
    const cycles = [
      cycle([
        training({
          scheduled_dates: [
            { date: '2026-12-02', has_executions: true, completed: true },
            { date: '2026-12-04', has_executions: false, completed: false },
            { date: '2026-12-05', has_executions: false, completed: false },
          ],
        }),
        training({ template_id: 2, scheduled_dates: [{ date: '2026-12-03', has_executions: true, completed: true }] }),
      ]),
      cycle([training({ scheduled_dates: [{ date: '2026-12-09', has_executions: true, completed: true }] })], 2),
    ];
    const result = doneDates(cycles, here(5, '2026-12-05'));
    expect([...(result ?? [])].sort()).toEqual(['2026-12-02', '2026-12-03', '2026-12-05', '2026-12-09']);
    expect(result?.has('2026-12-04')).toBe(false);
  });
});

describe('DIARY-13, DIARY-29: doneDates without scheduled_dates', () => {
  it('is null for a null or undefined cycle list', () => {
    expect(doneDates(null, here(5, '2026-12-05'))).toBeNull();
    expect(doneDates(undefined, NONE)).toBeNull();
  });

  it('is null when no training carries scheduled_dates (older backend), even with device dates', () => {
    expect(doneDates([cycle([training(), training({ template_id: 2 })])], here(5, '2026-12-05'))).toBeNull();
  });

  it('is null for an empty cycle list', () => {
    expect(doneDates([], NONE)).toBeNull();
  });

  it('is null when the server or the stored copy does not say which dates are completed', () => {
    const old = [cycle([training({ scheduled_dates: [{ date: '2026-12-02', has_executions: true }] })])];
    expect(doneDates(old, here(5, '2026-12-02'))).toBeNull();
  });

  it('with an empty scheduled_dates, returns an empty set, not null', () => {
    expect(doneDates([cycle([training({ scheduled_dates: [] })])], here(5, '2026-12-05'))).toEqual(new Set());
  });
});

describe('DIARY-40: only every exercise concludes a workout', () => {
  const started = training({ exercise_count: 8, scheduled_dates: [{ date: '2026-12-02', has_executions: true, completed: false }] });

  it('7 of 8 is not concluded, on the server or on the device', () => {
    expect(doneDates([cycle([started])], here(7, '2026-12-02'))).toEqual(new Set());
    expect(doneCount(started, here(7, '2026-12-02'))).toBe(0);
  });

  it('8 of 8 on the device is concluded before it is sent', () => {
    expect(doneDates([cycle([started])], here(8, '2026-12-02'))).toEqual(new Set(['2026-12-02']));
  });

  it('a training without exercises is never concluded by the device', () => {
    const empty = training({ exercise_count: 0, scheduled_dates: [{ date: '2026-12-02', has_executions: false, completed: false }] });
    expect(doneCount(empty, here(1, '2026-12-02'))).toBe(0);
  });
});

describe('DIARY-28: doneCount', () => {
  const t = training({
    scheduled_dates: [
      { date: '2026-12-02', has_executions: true, completed: true },
      { date: '2026-12-04', has_executions: false, completed: false },
      { date: '2026-12-09', has_executions: false, completed: false },
    ],
  });

  it('counts the server-concluded dates', () => {
    expect(doneCount(t, NONE)).toBe(1);
  });

  it('counts a date concluded on the device once, even when the server also has it', () => {
    expect(doneCount(t, here(5, '2026-12-04', '2026-12-02'))).toBe(2);
  });

  it('ignores device dates that are not scheduled for the training', () => {
    expect(doneCount(t, here(5, '2026-12-20'))).toBe(1);
  });

  it('is 0 without scheduled_dates', () => {
    expect(doneCount(training(), here(5, '2026-12-02'))).toBe(0);
  });
});

describe('DONE-06: the month calendar also tells the concluded dates', () => {
  const days = [
    { date: '2026-11-02', completed: true },
    { date: '2026-11-03', completed: false },
  ];

  it('marks them even when no active cycle can say', () => {
    expect(withCalendar(null, days)).toEqual(new Set(['2026-11-02']));
  });

  it('adds them to what the cycles and the device say', () => {
    expect(withCalendar(new Set(['2026-12-05']), days)).toEqual(new Set(['2026-12-05', '2026-11-02']));
  });

  it('stays unknown with an older backend', () => {
    expect(withCalendar(null, [{ date: '2026-11-02' }])).toBeNull();
    expect(withCalendar(new Set(['2026-12-05']), [{ date: '2026-11-02' }])).toEqual(new Set(['2026-12-05']));
  });
});
