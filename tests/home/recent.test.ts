import { recentWorkouts } from '@/features/home/domain/recent';
import type { CycleTraining, CycleTrainings } from '@/services/endpoints/diary';

const TODAY = '2026-12-09';
const training = (over: Partial<CycleTraining> = {}): CycleTraining => ({
  template_id: 1,
  name: 'Treino A',
  level: 1,
  frequency: null,
  exercise_count: 5,
  scheduled_count: 3,
  ...over,
});
const cycles = (trainings: CycleTraining[]): CycleTrainings => [
  { cycle_id: 1, cycle_name: 'Ciclo 1', start_date: '2026-11-01', end_date: '2026-12-31', trainings },
];
const entry = (date: string, has_executions = true) => ({ date, has_executions, completed: has_executions });

describe('HOME-12, HOME-13: recentWorkouts', () => {
  it('is null when the conclusion is unknown (done null), so the block is hidden', () => {
    expect(recentWorkouts(cycles([training()]), null, TODAY)).toBeNull();
  });

  it('is an empty list when nothing is concluded', () => {
    expect(recentWorkouts(cycles([training()]), new Set(), TODAY)).toEqual([]);
  });

  it('lists the three latest, newest first, with the name of the training that was scheduled', () => {
    const data = cycles([
      training({ name: 'Treino A', scheduled_dates: [entry('2026-12-01'), entry('2026-12-04'), entry('2026-12-08')] }),
      training({ template_id: 2, name: 'Treino B', scheduled_dates: [entry('2026-12-02'), entry('2026-12-06')] }),
    ]);
    const done = new Set(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-06', '2026-12-08']);

    expect(recentWorkouts(data, done, TODAY)).toEqual([
      { date: '2026-12-08', name: 'Treino A' },
      { date: '2026-12-06', name: 'Treino B' },
      { date: '2026-12-04', name: 'Treino A' },
    ]);
  });

  it('respects a smaller limit and returns fewer when fewer are concluded', () => {
    const data = cycles([training({ scheduled_dates: [entry('2026-12-01'), entry('2026-12-02')] })]);
    const done = new Set(['2026-12-01', '2026-12-02']);

    expect(recentWorkouts(data, done, TODAY, 1)).toEqual([{ date: '2026-12-02', name: 'Treino A' }]);
    expect(recentWorkouts(data, done, TODAY)).toHaveLength(2);
  });

  it('includes today and never a future date', () => {
    const data = cycles([training({ scheduled_dates: [entry('2026-12-09'), entry('2026-12-10'), entry('2026-12-08')] })]);
    const done = new Set(['2026-12-08', '2026-12-09', '2026-12-10']);

    expect(recentWorkouts(data, done, TODAY)?.map((item) => item.date)).toEqual(['2026-12-09', '2026-12-08']);
  });

  it('a date concluded only on the device is named "Treino"', () => {
    const data = cycles([training({ scheduled_dates: [entry('2026-12-01')] })]);

    expect(recentWorkouts(data, new Set(['2026-12-05', '2026-12-01']), TODAY)).toEqual([
      { date: '2026-12-05', name: 'Treino' },
      { date: '2026-12-01', name: 'Treino A' },
    ]);
  });

  it('orders across a month and a year turn', () => {
    const done = new Set(['2026-12-31', '2027-01-02', '2026-11-30']);

    expect(recentWorkouts(cycles([training({ scheduled_dates: [] })]), done, '2027-01-03')?.map((item) => item.date)).toEqual([
      '2027-01-02',
      '2026-12-31',
      '2026-11-30',
    ]);
  });
});
