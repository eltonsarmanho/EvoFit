import { removalState } from '@/features/diary/domain/removal';
import type { DayLoad, DayRow } from '@/features/diary/use-day-detail';
import type { CycleTrainings } from '@/services/endpoints/diary';

const DATE = '2026-12-07';

function cycles(scheduled: { date: string; has_executions: boolean }[] | undefined): CycleTrainings {
  return [
    {
      cycle_id: 1,
      cycle_name: 'Ciclo',
      start_date: '2026-12-01',
      end_date: '2026-12-31',
      trainings: [{ template_id: 5, name: 'Treino A', level: 1, frequency: null, exercise_count: 2, scheduled_count: 1, scheduled_dates: scheduled }],
    },
  ] as CycleTrainings;
}

const rows = (...loads: DayLoad[]): DayRow[] =>
  loads.map((load, index) => ({ exercise: { id: index + 1 } as DayRow['exercise'], load }));
const none = rows({ kind: 'none' }, { kind: 'none' });
const free = new Set<string>();
const open = cycles([{ date: DATE, has_executions: false }]);

describe('removalState (DUNS-01..04)', () => {
  it('removable when scheduled, no executions, no loads and nothing concluded here', () => {
    expect(removalState(DATE, none, open, free)).toBe('removable');
  });

  it.each([
    ['cycles not loaded (undefined)', undefined],
    ['cycles failed or none (null)', null],
    ['an older backend without scheduled_dates', cycles(undefined)],
    ['the date is in no list', cycles([{ date: '2026-12-08', has_executions: false }])],
    ['no cycles at all', [] as CycleTrainings],
  ])('hidden when %s', (_name, input) => {
    expect(removalState(DATE, none, input, free)).toBe('hidden');
  });

  it('hidden when a load could not be read (unknown)', () => {
    expect(removalState(DATE, rows({ kind: 'none' }, { kind: 'unknown' }), open, free)).toBe('hidden');
  });

  it.each([
    ['the server says has_executions', none, cycles([{ date: DATE, has_executions: true }]), free],
    ['a load is registered', rows({ kind: 'registered', text: '40kg', sets: 3 }, { kind: 'none' }), open, free],
    ['a load is pending', rows({ kind: 'pending', text: '40kg', sets: 3 }, { kind: 'none' }), open, free],
    ['the device concluded an exercise of the date', none, open, new Set([DATE])],
  ])('concluded when %s', (_name, dayRows, input, local) => {
    expect(removalState(DATE, dayRows, input, local)).toBe('concluded');
  });

  it.each([
    ['the concluded entry is the second of the same training', [{ date: DATE, has_executions: false }, { date: DATE, has_executions: true }], undefined],
    ['the concluded entry is in the second training', [{ date: DATE, has_executions: false }], [{ date: DATE, has_executions: true }]],
  ])('concluded when the date repeats and %s', (_name, first, second) => {
    const input = cycles(first);
    if (second) input[0].trainings.push({ ...input[0].trainings[0], template_id: 6, scheduled_dates: second });
    expect(removalState(DATE, none, input, free)).toBe('concluded');
  });

  it('a conclusion on another date does not block this one', () => {
    expect(removalState(DATE, none, open, new Set(['2026-12-08']))).toBe('removable');
  });

  it('concluded wins over unknown loads when the server already says has_executions', () => {
    expect(removalState(DATE, rows({ kind: 'unknown' }), cycles([{ date: DATE, has_executions: true }]), free)).toBe('concluded');
  });

  it('finds the date in any training of any cycle', () => {
    const two = [...cycles([{ date: '2026-12-02', has_executions: false }]), ...open];
    expect(removalState(DATE, none, two, free)).toBe('removable');
  });
});
