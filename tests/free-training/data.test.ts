import { sendQueued } from '@/features/training/outbox';
import { apiClient } from '@/services/api/client';
import { cycleTrainingsSchema, dayExercisesSchema } from '@/services/endpoints/diary';

const cycle = {
  cycle_id: 3,
  cycle_name: 'Ciclo',
  start_date: '2026-12-01',
  end_date: '2026-12-31',
  trainings: [{ template_id: 5, name: 'Treino A', level: 2, frequency: null, exercise_count: 8, scheduled_count: 0 }],
};
const free = {
  template_id: 99,
  name: 'Treino Livre',
  scheduled_count: 1,
  scheduled_dates: [{ date: '2026-12-09', has_executions: false, completed: false }],
};

describe('FREE-01, FREE-04: cycle-trainings', () => {
  it('puts the free workout after the trainings of the cycle, and reading the copy again changes nothing', () => {
    const parsed = cycleTrainingsSchema.parse([{ ...cycle, free_training: free }]);

    expect(parsed[0].trainings.map((training) => training.name)).toEqual(['Treino A', 'Treino Livre']);
    expect(parsed[0].trainings[1]).toEqual({ ...free, level: 0, frequency: null, exercise_count: 1, free: true });
    expect(cycleTrainingsSchema.parse(JSON.parse(JSON.stringify(parsed)))).toEqual(parsed);
  });

  it.each([{}, { free_training: null }])('adds nothing when the server offers none (%j)', (extra) => {
    expect(cycleTrainingsSchema.parse([{ ...cycle, ...extra }])).toEqual([cycle]);
  });
});

describe('FREE-05: the day', () => {
  it('keeps the free record of the day', () => {
    const day = { schedule_id: 1, training_type: 'Treino Livre', date: '2026-12-09', exercises: [] };
    const record = { activities: ['corrida'], duration_minutes: 40, effort: 5, note: null };

    expect(dayExercisesSchema.parse({ ...day, free: { record } }).free).toEqual({ record });
    expect(dayExercisesSchema.parse({ ...day, free: { record: null } }).free).toEqual({ record: null });
    expect(dayExercisesSchema.parse(day).free).toBeUndefined();
  });
});

describe('FREE-10: the queue sends each item to its own route', () => {
  const put = jest.spyOn(apiClient, 'put').mockResolvedValue({ data: {} });
  const post = jest.spyOn(apiClient, 'post').mockResolvedValue({ data: {} });
  beforeEach(() => jest.clearAllMocks());

  it('a free record goes to the free workout of its schedule, with only the record', async () => {
    const record = { activities: ['corrida'], duration_minutes: 40, effort: 5, note: null };

    await sendQueued({ ...record, schedule_id: 7, exercise_id: 0 } as never);

    expect(put).toHaveBeenCalledWith('/diary/free-workouts/7', record);
    expect(post).not.toHaveBeenCalled();
  });

  it('an exercise goes to the executions', async () => {
    await sendQueued({ schedule_id: 7, exercise_id: 3, actual_weight: '10', sets_completed: 3, reps_completed: null, notes: null });

    expect(post).toHaveBeenCalledWith('/diary/exercise-executions', expect.objectContaining({ exercise_id: 3 }));
    expect(put).not.toHaveBeenCalled();
  });
});
