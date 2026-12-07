import { weekDays, weekMonths, weekSummary } from '@/features/home/domain/week';

describe('HOME-07: weekDays (Sunday to Saturday of the local day)', () => {
  it('a Wednesday gives the Sunday before through the Saturday after', () => {
    expect(weekDays('2026-12-09')).toEqual([
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
  });

  it('a Sunday starts its own week', () => {
    const days = weekDays('2026-12-06');
    expect(days[0]).toBe('2026-12-06');
    expect(days[6]).toBe('2026-12-12');
  });

  it('a Saturday ends its own week', () => {
    const days = weekDays('2026-12-12');
    expect(days[0]).toBe('2026-12-06');
    expect(days[6]).toBe('2026-12-12');
  });

  it('crosses the end of a month', () => {
    expect(weekDays('2026-12-02')).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ]);
  });

  it('crosses the end of a year', () => {
    expect(weekDays('2026-12-31')).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('crosses a leap day', () => {
    expect(weekDays('2028-03-01')[0]).toBe('2028-02-27');
    expect(weekDays('2028-03-01')).toContain('2028-02-29');
  });

  it.each([
    ['2026-03-11', ['2026-03-08', '2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13', '2026-03-14']],
    ['2026-03-31', ['2026-03-29', '2026-03-30', '2026-03-31', '2026-04-01', '2026-04-02', '2026-04-03', '2026-04-04']],
    ['2026-10-28', ['2026-10-25', '2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31']],
    ['2026-11-04', ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07']],
  ])('keeps seven consecutive days across a clock change (%s)', (today, expected) => {
    expect(weekDays(today)).toEqual(expected);
  });
});

describe('HOME-10: weekMonths', () => {
  it('a week inside one month touches only that month', () => {
    expect(weekMonths(weekDays('2026-12-09'))).toEqual([{ year: 2026, month: 12 }]);
  });

  it('a week across a month end touches both, in order', () => {
    expect(weekMonths(weekDays('2026-12-02'))).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
    ]);
  });

  it('a week across a year end touches December and January', () => {
    expect(weekMonths(weekDays('2026-12-31'))).toEqual([
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);
  });
});

describe('HOME-08, HOME-09, HOME-11: weekSummary', () => {
  // Week of Wednesday 2026-12-09: Sun 6 ... Sat 12.
  const today = '2026-12-09';
  const days = weekDays(today);
  const states = (summary: ReturnType<typeof weekSummary>) => summary.days.map((day) => day.state);

  it('a Monday concluded, today free and a Friday scheduled: 1 of 2, states per day', () => {
    const summary = weekSummary({
      days,
      today,
      scheduled: new Set(['2026-12-07', '2026-12-11']),
      done: new Set(['2026-12-07']),
    });

    expect(states(summary)).toEqual(['free', 'done', 'free', 'today', 'free', 'scheduled', 'free']);
    expect(summary.days.map((day) => day.date)).toEqual(days);
    expect(summary.scheduledCount).toBe(2);
    expect(summary.doneCount).toBe(1);
  });

  it('a scheduled day in the past that is not concluded is missed', () => {
    const summary = weekSummary({ days, today, scheduled: new Set(['2026-12-08']), done: new Set() });

    expect(summary.days[2].state).toBe('missed');
    expect(summary.doneCount).toBe(0);
  });

  it('today scheduled and concluded is done; scheduled and not concluded is today', () => {
    const scheduled = new Set([today]);

    expect(weekSummary({ days, today, scheduled, done: new Set([today]) }).days[3].state).toBe('done');
    expect(weekSummary({ days, today, scheduled, done: new Set() }).days[3].state).toBe('today');
  });

  it('a future scheduled day stays scheduled even when done has no entry for it', () => {
    const summary = weekSummary({ days, today, scheduled: new Set(['2026-12-12']), done: new Set() });

    expect(summary.days[6].state).toBe('scheduled');
  });

  it('a concluded day the calendar did not list still counts as scheduled, so done never exceeds scheduled', () => {
    const summary = weekSummary({ days, today, scheduled: new Set(), done: new Set(['2026-12-07']) });

    expect(summary.days[1].state).toBe('done');
    expect(summary.scheduledCount).toBe(1);
    expect(summary.doneCount).toBe(1);
  });

  it('dates outside the week are ignored', () => {
    const summary = weekSummary({
      days,
      today,
      scheduled: new Set(['2026-11-30', '2026-12-13']),
      done: new Set(['2026-12-05']),
    });

    expect(summary.scheduledCount).toBe(0);
    expect(summary.doneCount).toBe(0);
    expect(states(summary)).toEqual(['free', 'free', 'free', 'today', 'free', 'free', 'free']);
  });

  it('unknown conclusion (done null): scheduled and free only, no done, no missed, doneCount null', () => {
    const summary = weekSummary({
      days,
      today,
      scheduled: new Set(['2026-12-07', '2026-12-09', '2026-12-11']),
      done: null,
    });

    expect(states(summary)).toEqual(['free', 'scheduled', 'free', 'today', 'free', 'scheduled', 'free']);
    expect(summary.scheduledCount).toBe(3);
    expect(summary.doneCount).toBeNull();
  });

  it('two entries for the same date count one day, never two (HOME edge case)', () => {
    const scheduled = ['2026-12-11', '2026-12-11'];

    expect(weekSummary({ days, today, scheduled, done: new Set() }).scheduledCount).toBe(1);
  });

  it('no training in the week: zero scheduled', () => {
    const summary = weekSummary({ days, today, scheduled: new Set(), done: new Set() });

    expect(summary.scheduledCount).toBe(0);
    expect(summary.doneCount).toBe(0);
  });

  it('the week of a month turn marks days of both months', () => {
    const crossing = weekDays('2026-12-02');
    const summary = weekSummary({
      days: crossing,
      today: '2026-12-02',
      scheduled: new Set(['2026-11-30', '2026-12-04']),
      done: new Set(['2026-11-30']),
    });

    expect(states(summary)).toEqual(['free', 'done', 'free', 'today', 'free', 'scheduled', 'free']);
    expect(summary.scheduledCount).toBe(2);
    expect(summary.doneCount).toBe(1);
  });
});

describe('DIARY-40: an unfinished workout in the week', () => {
  const states = (done: string[] | null) =>
    weekSummary({
      days: weekDays('2026-12-09'),
      today: '2026-12-09',
      scheduled: ['2026-12-07', '2026-12-08', '2026-12-10'],
      done: done && new Set(done),
      started: new Set(['2026-12-07', '2026-12-10']),
    }).days.map((day) => day.state);

  it('a past day with part of it registered is incomplete, neither concluded nor missed', () => {
    expect(states([])).toEqual(['free', 'incomplete', 'missed', 'today', 'scheduled', 'free', 'free']);
  });

  it('is only scheduled when the conclusion is unknown', () => {
    expect(states(null)[1]).toBe('scheduled');
  });
});
