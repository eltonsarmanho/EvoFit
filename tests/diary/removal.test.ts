import { removalState, type CyclesInput } from '@/features/diary/domain/removal';
import type { DayLoad, DayRow } from '@/features/diary/use-day-detail';
import type { CycleTrainings } from '@/services/endpoints/diary';

const DATE = '2026-12-07';

function cycles(scheduled: { date: string; has_executions: boolean; completed?: boolean }[] | undefined): CycleTrainings {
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
const open = cycles([{ date: DATE, has_executions: false, completed: false }]);
const ok = (data: CycleTrainings, source: 'network' | 'cache' = 'network'): CyclesInput => ({ status: 'ok', data, source });
type Src = 'network' | 'cache';
const st = (
  dayRows: DayRow[],
  cycleInput: CyclesInput,
  local: ReadonlySet<string>,
  daySource: Src = 'network',
  executionsSource: Src | null = 'network',
) => removalState(DATE, dayRows, cycleInput, local, daySource, executionsSource);
const loading: CyclesInput = { status: 'loading' };
const failed: CyclesInput = { status: 'error' };

describe('removalState (DUNS-01..04, DUNS-19, DUNS-20)', () => {
  it('removable when the server has the rule, no executions, no loads and nothing concluded here', () => {
    expect(st(none, ok(open), free)).toBe('removable');
  });

  it.each([
    ['the date is in no list (ended cycle, other training)', cycles([{ date: '2026-12-08', has_executions: false, completed: false }])],
    ['the lists are empty but defined', cycles([])],
  ])('removable when the server has the rule and %s', (_name, input) => {
    expect(st(none, ok(input), free)).toBe('removable');
  });

  it('removable when only another training carries the field', () => {
    const input = cycles(undefined);
    input[0].trainings.push({ ...input[0].trainings[0], template_id: 6, scheduled_dates: [] });
    expect(st(none, ok(input), free)).toBe('removable');
  });

  it.each([
    ['an older backend without scheduled_dates', ok(cycles(undefined))],
    ['no cycles at all', ok([] as CycleTrainings)],
    ['the query failed', failed],
  ])('unsupported when %s', (_name, input) => {
    expect(st(none, input, free)).toBe('unsupported');
  });

  it('loading while cycle-trainings loads', () => {
    expect(st(none, loading, free)).toBe('loading');
  });

  it('unknown_loads when a load could not be read and the server has the rule', () => {
    expect(st(rows({ kind: 'none' }, { kind: 'unknown' }), ok(open), free)).toBe('unknown_loads');
  });

  it('unsupported wins over unknown_loads, loading wins over unknown_loads', () => {
    const unreadable = rows({ kind: 'unknown' });
    expect(st(unreadable, ok(cycles(undefined)), free)).toBe('unsupported');
    expect(st(unreadable, loading, free)).toBe('loading');
  });

  it.each([
    ['the server says has_executions', none, ok(cycles([{ date: DATE, has_executions: true, completed: true }])), free],
    ['a load is registered', rows({ kind: 'registered', text: '40kg', sets: 3 }, { kind: 'none' }), ok(open), free],
    ['a load is pending', rows({ kind: 'pending', text: '40kg', sets: 3 }, { kind: 'none' }), ok(open), free],
    ['the device concluded an exercise of the date', none, ok(open), new Set([DATE])],
    ['a load is registered and the backend has no rule', rows({ kind: 'registered', text: '40kg', sets: 3 }), ok(cycles(undefined)), free],
    ['a load is pending while cycles load', rows({ kind: 'pending', text: '40kg', sets: 3 }), loading, free],
    ['the device concluded the date and the query failed', none, failed, new Set([DATE])],
  ])('concluded when %s', (_name, dayRows, input, local) => {
    expect(st(dayRows, input, local)).toBe('concluded');
  });

  it.each([
    ['the concluded entry is the second of the same training', [{ date: DATE, has_executions: false, completed: false }, { date: DATE, has_executions: true, completed: true }], undefined],
    ['the concluded entry is in the second training', [{ date: DATE, has_executions: false, completed: false }], [{ date: DATE, has_executions: true, completed: true }]],
  ])('concluded when the date repeats and %s', (_name, first, second) => {
    const input = cycles(first);
    if (second) input[0].trainings.push({ ...input[0].trainings[0], template_id: 6, scheduled_dates: second });
    expect(st(none, ok(input), free)).toBe('concluded');
  });

  it('a conclusion on another date does not block this one', () => {
    expect(st(none, ok(open), new Set(['2026-12-08']))).toBe('removable');
  });

  it('has_executions on another date does not block this one', () => {
    expect(st(none, ok(cycles([{ date: '2026-12-08', has_executions: true, completed: true }])), free)).toBe('removable');
  });

  it('concluded wins over unknown loads when the server already says has_executions', () => {
    expect(st(rows({ kind: 'unknown' }), ok(cycles([{ date: DATE, has_executions: true, completed: true }])), free)).toBe('concluded');
  });

  it('finds the date in any training of any cycle', () => {
    const two = [...cycles([{ date: '2026-12-02', has_executions: false, completed: false }]), ...open];
    expect(st(none, ok(two), free)).toBe('removable');
  });

  describe('unconfirmed: only data read from the network may offer the removal (DUNS-20)', () => {
    it.each([
      ['cycle-trainings came from the stored copy', none, ok(open, 'cache'), 'network'],
      ['the day executions came from the stored copy', none, ok(open), 'cache'],
      ['both came from the stored copy', none, ok(open, 'cache'), 'cache'],
      ['a stored copy of cycle-trainings has no scheduled_dates', none, ok(cycles(undefined), 'cache'), 'network'],
      ['the day came from the stored copy and cycle-trainings failed', none, failed, 'cache'],
      ['the day came from the stored copy and a load is unreadable', rows({ kind: 'unknown' }), ok(open), 'cache'],
    ] as const)('unconfirmed when %s', (_name, dayRows, input, daySource) => {
      expect(st(dayRows, input, free, daySource)).toBe('unconfirmed');
    });

    it('removable only when cycle-trainings, the day and the executions all came from the network', () => {
      expect(st(none, ok(open, 'network'), free, 'network', 'network')).toBe('removable');
    });

    it('unconfirmed when the executions came from the stored copy and the rest from the network', () => {
      expect(st(none, ok(open), free, 'network', 'cache')).toBe('unconfirmed');
    });

    it('never removable when the executions have no network proof (failed without a copy)', () => {
      expect(st(none, ok(open), free, 'network', null)).not.toBe('removable');
    });

    it('concluded still wins when the executions come from the stored copy', () => {
      expect(st(rows({ kind: 'registered', text: '40kg', sets: 3 }), ok(open), free, 'network', 'cache')).toBe('concluded');
    });

    it.each([
      ['the server says has_executions', none, ok(cycles([{ date: DATE, has_executions: true, completed: true }]), 'cache'), free],
      ['a load is registered', rows({ kind: 'registered', text: '40kg', sets: 3 }), ok(open), free],
      ['the device concluded the date', none, ok(open, 'cache'), new Set([DATE])],
    ])('concluded still wins with a stored copy when %s', (_name, dayRows, input, local) => {
      expect(st(dayRows, input, local, 'cache')).toBe('concluded');
    });

    it('loading wins over unconfirmed', () => {
      expect(st(none, loading, free, 'cache')).toBe('loading');
    });
  });
});

it('DIARY-40: a started, unfinished workout keeps its protection against removal', () => {
  const started = cycles([{ date: '2026-12-07', has_executions: true, completed: false }]);

  expect(removalState('2026-12-07', [], { status: 'ok', data: started, source: 'network' }, new Set(), 'network', 'network')).toBe('concluded');
});

it('DONE-04: a recorded conclusion blocks the removal even with no record left', () => {
  const kept = cycles([{ date: '2026-12-07', has_executions: false, completed: true }]);

  expect(removalState('2026-12-07', [], { status: 'ok', data: kept, source: 'network' }, new Set(), 'network', 'network')).toBe('concluded');
});

describe('partial-finish: a skipped exercise is a record', () => {
  it('blocks the removal of the schedule', () => {
    const dayRows = rows({ kind: 'skipped', reason: '', pending: false }, { kind: 'none' });

    expect(removalState('2026-12-07', dayRows, { status: 'loading' }, new Set(), 'network', 'network')).toBe('concluded');
  });
});
