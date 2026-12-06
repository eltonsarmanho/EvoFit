import { nextWorkout, todayState } from '@/features/home/domain/today';
import type { CalendarDay, CycleTraining, CycleTrainings } from '@/services/endpoints/diary';

const TODAY = '2026-12-09';
const NONE: ReadonlySet<string> = new Set();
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
const entry = (date: string, has_executions = false) => ({ date, has_executions });
const scheduledDay: CalendarDay = { date: TODAY, scheduled_training: 'Treino B' };

describe('HOME-01, HOME-05, HOME-06: todayState', () => {
  it('is unknown while the month loads, whatever else is known', () => {
    expect(todayState({ today: TODAY, status: 'loading', day: undefined, done: NONE, localConcluded: NONE })).toEqual({ kind: 'unknown' });
    expect(todayState({ today: TODAY, status: 'loading', day: scheduledDay, done: new Set([TODAY]), localConcluded: NONE })).toEqual({
      kind: 'unknown',
    });
  });

  it('is unknown when the read failed: never rest, never concluded', () => {
    expect(todayState({ today: TODAY, status: 'error', day: undefined, done: new Set([TODAY]), localConcluded: new Set([TODAY]) })).toEqual({
      kind: 'unknown',
    });
  });

  it('no training today is rest', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: undefined, done: NONE, localConcluded: NONE })).toEqual({ kind: 'rest' });
  });

  it('a calendar entry without a scheduled training (activity only) or with an empty name is rest', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: { date: TODAY }, done: NONE, localConcluded: NONE })).toEqual({ kind: 'rest' });
    expect(todayState({ today: TODAY, status: 'ready', day: { date: TODAY, scheduled_training: '' }, done: NONE, localConcluded: NONE })).toEqual({
      kind: 'rest',
    });
  });

  it('a scheduled training not concluded is scheduled with its name and no resume', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: scheduledDay, done: NONE, localConcluded: NONE })).toEqual({
      kind: 'scheduled',
      name: 'Treino B',
      resume: false,
    });
  });

  it('a scheduled training with an exercise concluded only on the device, not yet in done, is scheduled with resume', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: scheduledDay, done: NONE, localConcluded: new Set([TODAY]) })).toEqual({
      kind: 'scheduled',
      name: 'Treino B',
      resume: true,
    });
  });

  it('a date in done is concluded, with the name of the training', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: scheduledDay, done: new Set([TODAY]), localConcluded: NONE })).toEqual({
      kind: 'concluded',
      name: 'Treino B',
    });
  });

  it('a concluded day the calendar does not name still shows "Treino"', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: undefined, done: new Set([TODAY]), localConcluded: NONE })).toEqual({
      kind: 'concluded',
      name: 'Treino',
    });
  });

  it('a conclusion on another date does not conclude today', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: scheduledDay, done: new Set(['2026-12-08']), localConcluded: NONE })).toEqual({
      kind: 'scheduled',
      name: 'Treino B',
      resume: false,
    });
  });

  it('done null (server without scheduled_dates) never asserts conclusion: scheduled, with resume from the device', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: scheduledDay, done: null, localConcluded: NONE })).toEqual({
      kind: 'scheduled',
      name: 'Treino B',
      resume: false,
    });
    expect(todayState({ today: TODAY, status: 'ready', day: scheduledDay, done: null, localConcluded: new Set([TODAY]) })).toEqual({
      kind: 'scheduled',
      name: 'Treino B',
      resume: true,
    });
  });

  it('done null and no training today is rest', () => {
    expect(todayState({ today: TODAY, status: 'ready', day: undefined, done: null, localConcluded: NONE })).toEqual({ kind: 'rest' });
  });
});

describe('HOME-04: nextWorkout', () => {
  it('is null without cycles, with null or undefined', () => {
    expect(nextWorkout([], TODAY)).toBeNull();
    expect(nextWorkout(null, TODAY)).toBeNull();
    expect(nextWorkout(undefined, TODAY)).toBeNull();
  });

  it('is null without scheduled_dates or without a date after today', () => {
    expect(nextWorkout([cycle([training()])], TODAY)).toBeNull();
    expect(nextWorkout([cycle([training({ scheduled_dates: [entry('2026-12-02'), entry(TODAY)] })])], TODAY)).toBeNull();
  });

  it('ignores today and the past and takes the earliest future date with the name of its training', () => {
    const cycles = [
      cycle([
        training({ name: 'Treino A', scheduled_dates: [entry('2026-12-02', true), entry(TODAY), entry('2026-12-16')] }),
        training({ template_id: 2, name: 'Treino B', scheduled_dates: [entry('2026-12-11'), entry('2026-12-18')] }),
      ]),
      cycle([training({ template_id: 3, name: 'Treino C', scheduled_dates: [entry('2026-12-13')] })], 2),
    ];

    expect(nextWorkout(cycles, TODAY)).toEqual({ date: '2026-12-11', name: 'Treino B' });
  });

  it('the first date wins whatever the order of the entries', () => {
    const cycles = [cycle([training({ name: 'Treino A', scheduled_dates: [entry('2027-01-05'), entry('2026-12-10')] })])];

    expect(nextWorkout(cycles, TODAY)).toEqual({ date: '2026-12-10', name: 'Treino A' });
  });

  it('a date repeated in two trainings keeps the first name', () => {
    const cycles = [
      cycle([
        training({ name: 'Treino A', scheduled_dates: [entry('2026-12-10')] }),
        training({ template_id: 2, name: 'Treino B', scheduled_dates: [entry('2026-12-10')] }),
      ]),
    ];

    expect(nextWorkout(cycles, TODAY)).toEqual({ date: '2026-12-10', name: 'Treino A' });
  });

  it('compares across a month and a year turn', () => {
    const cycles = [cycle([training({ name: 'Treino A', scheduled_dates: [entry('2027-01-02'), entry('2026-12-31')] })])];

    expect(nextWorkout(cycles, '2026-12-30')).toEqual({ date: '2026-12-31', name: 'Treino A' });
    expect(nextWorkout(cycles, '2026-12-31')).toEqual({ date: '2027-01-02', name: 'Treino A' });
  });

  it('ignores a date that is not written YYYY-MM-DD', () => {
    expect(nextWorkout([cycle([training({ scheduled_dates: [entry('amanhã')] })])], TODAY)).toBeNull();
  });
});
