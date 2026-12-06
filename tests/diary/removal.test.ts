import { removalState, type CyclesInput } from '@/features/diary/domain/removal';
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
const ok = (data: CycleTrainings): CyclesInput => ({ status: 'ok', data });
const loading: CyclesInput = { status: 'loading' };
const failed: CyclesInput = { status: 'error' };

describe('removalState (DUNS-01..04, DUNS-19)', () => {
  it('removable when the server has the rule, no executions, no loads and nothing concluded here', () => {
    expect(removalState(DATE, none, ok(open), free)).toBe('removable');
  });

  it.each([
    ['the date is in no list (ended cycle, other training)', cycles([{ date: '2026-12-08', has_executions: false }])],
    ['the lists are empty but defined', cycles([])],
  ])('removable when the server has the rule and %s', (_name, input) => {
    expect(removalState(DATE, none, ok(input), free)).toBe('removable');
  });

  it('removable when only another training carries the field', () => {
    const input = cycles(undefined);
    input[0].trainings.push({ ...input[0].trainings[0], template_id: 6, scheduled_dates: [] });
    expect(removalState(DATE, none, ok(input), free)).toBe('removable');
  });

  it.each([
    ['an older backend without scheduled_dates', ok(cycles(undefined))],
    ['no cycles at all', ok([] as CycleTrainings)],
    ['the query failed', failed],
  ])('unsupported when %s', (_name, input) => {
    expect(removalState(DATE, none, input, free)).toBe('unsupported');
  });

  it('loading while cycle-trainings loads', () => {
    expect(removalState(DATE, none, loading, free)).toBe('loading');
  });

  it('unknown_loads when a load could not be read and the server has the rule', () => {
    expect(removalState(DATE, rows({ kind: 'none' }, { kind: 'unknown' }), ok(open), free)).toBe('unknown_loads');
  });

  it('unsupported wins over unknown_loads, loading wins over unknown_loads', () => {
    const unreadable = rows({ kind: 'unknown' });
    expect(removalState(DATE, unreadable, ok(cycles(undefined)), free)).toBe('unsupported');
    expect(removalState(DATE, unreadable, loading, free)).toBe('loading');
  });

  it.each([
    ['the server says has_executions', none, ok(cycles([{ date: DATE, has_executions: true }])), free],
    ['a load is registered', rows({ kind: 'registered', text: '40kg', sets: 3 }, { kind: 'none' }), ok(open), free],
    ['a load is pending', rows({ kind: 'pending', text: '40kg', sets: 3 }, { kind: 'none' }), ok(open), free],
    ['the device concluded an exercise of the date', none, ok(open), new Set([DATE])],
    ['a load is registered and the backend has no rule', rows({ kind: 'registered', text: '40kg', sets: 3 }), ok(cycles(undefined)), free],
    ['a load is pending while cycles load', rows({ kind: 'pending', text: '40kg', sets: 3 }), loading, free],
    ['the device concluded the date and the query failed', none, failed, new Set([DATE])],
  ])('concluded when %s', (_name, dayRows, input, local) => {
    expect(removalState(DATE, dayRows, input, local)).toBe('concluded');
  });

  it.each([
    ['the concluded entry is the second of the same training', [{ date: DATE, has_executions: false }, { date: DATE, has_executions: true }], undefined],
    ['the concluded entry is in the second training', [{ date: DATE, has_executions: false }], [{ date: DATE, has_executions: true }]],
  ])('concluded when the date repeats and %s', (_name, first, second) => {
    const input = cycles(first);
    if (second) input[0].trainings.push({ ...input[0].trainings[0], template_id: 6, scheduled_dates: second });
    expect(removalState(DATE, none, ok(input), free)).toBe('concluded');
  });

  it('a conclusion on another date does not block this one', () => {
    expect(removalState(DATE, none, ok(open), new Set(['2026-12-08']))).toBe('removable');
  });

  it('has_executions on another date does not block this one', () => {
    expect(removalState(DATE, none, ok(cycles([{ date: '2026-12-08', has_executions: true }])), free)).toBe('removable');
  });

  it('concluded wins over unknown loads when the server already says has_executions', () => {
    expect(removalState(DATE, rows({ kind: 'unknown' }), ok(cycles([{ date: DATE, has_executions: true }])), free)).toBe('concluded');
  });

  it('finds the date in any training of any cycle', () => {
    const two = [...cycles([{ date: '2026-12-02', has_executions: false }]), ...open];
    expect(removalState(DATE, none, ok(two), free)).toBe('removable');
  });
});
