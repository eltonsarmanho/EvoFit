import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import {
  deleteExecution,
  getAvailableTrainings,
  getCycleTrainings,
  getDayExercises,
  postExecution,
  scheduleTraining,
  unscheduleTraining,
} from '@/services/endpoints/diary';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';

let fake: FakeAdapter;
beforeEach(() => {
  // The real interceptors turn every HTTP failure into an AppApiError, as in the app.
  installAuthInterceptors(apiClient, {
    session: { getCurrent: () => null, applyRefreshed: () => 'stale', end: jest.fn() },
    baseUrl: apiClient.defaults.baseURL ?? '',
    refresh: jest.fn(),
    revoke: jest.fn(),
  });
  fake = installFakeAdapter(apiClient);
});
afterEach(() => fake.uninstall());

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected rejection');
}

const exercise = {
  id: 5,
  template_exercise_id: 50,
  exercise_name: 'Supino reto',
  category: 'Peito',
  details: '3x10 - 60seg',
  weight: '40',
  last_session_weight: '37.5',
  last_session_date: '2026-11-27',
  planned_sets: 3,
  planned_reps: '10',
  urls: ['https://video.test/a'],
  order: 1,
  is_alongamento: false,
  is_aquecimento: false,
  is_custom: false,
};
const dayBody = {
  schedule_id: 10,
  training_type: 'Treino A',
  training_level: 'Intermediário',
  date: '2026-12-04',
  exercises: [exercise],
};

describe('getDayExercises (TRAIN-01, TRAIN-03, TRAIN-04)', () => {
  it('GETs /diary/exercises/2026-12-04 without google_id in the URL or params and returns the validated body', async () => {
    fake.on('GET', '/diary/exercises/2026-12-04', { data: dayBody });
    const result = await getDayExercises('2026-12-04');

    expect(fake.calls).toHaveLength(1);
    const call = fake.calls[0];
    expect(call.method).toBe('GET');
    expect(call.url).toBe('http://api.test/api/diary/exercises/2026-12-04');
    expect(call.url).not.toContain('google_id');
    expect(call.params).toBeUndefined();
    expect(result.schedule_id).toBe(10);
    expect(result.training_type).toBe('Treino A');
    expect(result.date).toBe('2026-12-04');
    expect(result.exercises).toHaveLength(1);
    expect(result.exercises[0]).toMatchObject({
      id: 5,
      exercise_name: 'Supino reto',
      weight: '40',
      last_session_weight: '37.5',
      last_session_date: '2026-11-27',
      planned_sets: 3,
      planned_reps: '10',
      order: 1,
    });
  });

  it('ignores the extra fields of the contract', async () => {
    fake.on('GET', '/diary/exercises/2026-12-04', { data: dayBody });
    const result = await getDayExercises('2026-12-04');
    expect(result).not.toHaveProperty('training_level');
    expect(result.exercises[0]).not.toHaveProperty('template_exercise_id');
    expect(result.exercises[0]).not.toHaveProperty('is_custom');
  });

  it('accepts null last_session_weight, urls and the other nullable fields', async () => {
    const bare = {
      ...exercise,
      last_session_weight: null,
      last_session_date: null,
      urls: null,
      category: null,
      details: null,
      weight: null,
      planned_sets: null,
      planned_reps: null,
    };
    fake.on('GET', '/diary/exercises/2026-12-04', { data: { ...dayBody, exercises: [bare] } });
    const result = await getDayExercises('2026-12-04');
    expect(result.exercises[0]).toMatchObject({ last_session_weight: null, urls: null, weight: null });
  });

  it('accepts a workout without exercises', async () => {
    fake.on('GET', '/diary/exercises/2026-12-04', { data: { ...dayBody, exercises: [] } });
    expect((await getDayExercises('2026-12-04')).exercises).toEqual([]);
  });

  it.each([
    ['a missing schedule_id', { ...dayBody, schedule_id: undefined }],
    ['a string schedule_id', { ...dayBody, schedule_id: '10' }],
    ['a missing training_type', { ...dayBody, training_type: undefined }],
    ['exercises not being a list', { ...dayBody, exercises: null }],
    ['an exercise without exercise_name', { ...dayBody, exercises: [{ ...exercise, exercise_name: undefined }] }],
    ['an exercise with a numeric weight', { ...dayBody, exercises: [{ ...exercise, weight: 40 }] }],
    ['an exercise without order', { ...dayBody, exercises: [{ ...exercise, order: undefined }] }],
    ['an empty body', null],
  ])('rejects a 200 with %s as invalid_response', async (_label, body) => {
    fake.on('GET', '/diary/exercises/2026-12-04', { data: body });
    const error = await rejection(getDayExercises('2026-12-04'));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'invalid_response' });
  });

  it('turns a 404 into AppApiError http with status 404', async () => {
    fake.on('GET', '/diary/exercises/2026-12-04', { status: 404, data: { detail: 'Nenhum treino agendado para esta data' } });
    const error = await rejection(getDayExercises('2026-12-04'));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'http', status: 404 });
  });
});

describe('postExecution (TRAIN-13, TRAIN-26)', () => {
  const payload = {
    schedule_id: 10,
    exercise_id: 5,
    actual_weight: '40-42.5-45kg',
    sets_completed: 3,
    reps_completed: '10-10-10',
    notes: null,
  };

  it('POSTs /diary/exercise-executions with exactly the six payload fields and no google_id', async () => {
    fake.on('POST', '/diary/exercise-executions', { data: { message: 'ok' } });
    await postExecution({ ...payload, extra: 'dropped', google_id: 'x' } as typeof payload);

    expect(fake.calls).toHaveLength(1);
    const call = fake.calls[0];
    expect(call.method).toBe('POST');
    expect(call.url).toBe('http://api.test/api/diary/exercise-executions');
    expect(call.url).not.toContain('google_id');
    expect(call.params).toBeUndefined();
    expect(call.json).toEqual({
      schedule_id: 10,
      exercise_id: 5,
      actual_weight: '40-42.5-45kg',
      sets_completed: 3,
      reps_completed: '10-10-10',
      notes: null,
    });
  });

  it.each([
    ['an empty body', undefined],
    ['an unexpected body', { surprise: [1, 2, 3] }],
    ['a plain text body', 'created'],
  ])('resolves on a 200 with %s', async (_label, data) => {
    fake.on('POST', '/diary/exercise-executions', { status: 200, data });
    await expect(postExecution(payload)).resolves.toBeUndefined();
  });

  it('resolves on any other 2xx, such as 204', async () => {
    fake.on('POST', '/diary/exercise-executions', { status: 204 });
    await expect(postExecution(payload)).resolves.toBeUndefined();
  });

  it.each([400, 404, 408, 422, 500])('rejects a %i as AppApiError http with that status', async (status) => {
    fake.on('POST', '/diary/exercise-executions', { status, data: { detail: 'x' } });
    const error = await rejection(postExecution(payload));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'http', status });
  });

  it('rejects a 429 with the status and the Retry-After seconds', async () => {
    fake.on('POST', '/diary/exercise-executions', { status: 429, headers: { 'Retry-After': '30' } });
    const error = await rejection(postExecution(payload));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'http', status: 429, retryAfter: 30 });
  });

  it('rejects a connection failure as network', async () => {
    fake.on('POST', '/diary/exercise-executions', { networkError: true });
    const error = await rejection(postExecution(payload));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'network' });
  });

  it('rejects a timeout as network', async () => {
    fake.on('POST', '/diary/exercise-executions', { timeout: true });
    await expect(postExecution(payload)).rejects.toMatchObject({ kind: 'network' });
  });
});

const training = {
  cycle_template_id: 3,
  template_id: 21,
  name: 'Inferior A',
  level: 2,
  frequency: '2x por semana',
  exercise_count: 8,
  scheduled_count: 4,
};
const cycle = {
  cycle_id: 7,
  cycle_name: 'Ciclo Dezembro',
  description: null,
  start_date: '2026-12-01',
  end_date: '2026-12-31',
  trainings: [training],
};

describe('getCycleTrainings (TRAIN-52)', () => {
  it('GETs /diary/calendar/cycle-trainings without google_id and returns the validated list', async () => {
    fake.on('GET', '/diary/calendar/cycle-trainings', { data: [cycle] });
    const result = await getCycleTrainings();

    expect(fake.calls).toHaveLength(1);
    const call = fake.calls[0];
    expect(call.method).toBe('GET');
    expect(call.url).toBe('http://api.test/api/diary/calendar/cycle-trainings');
    expect(call.params).toBeUndefined();
    expect(result).toEqual([
      {
        cycle_id: 7,
        cycle_name: 'Ciclo Dezembro',
        start_date: '2026-12-01',
        end_date: '2026-12-31',
        trainings: [
          { template_id: 21, name: 'Inferior A', level: 2, frequency: '2x por semana', exercise_count: 8, scheduled_count: 4 },
        ],
      },
    ]);
  });

  it('accepts an empty list (no active cycle, TRAIN-54) and a cycle without trainings', async () => {
    fake.on('GET', '/diary/calendar/cycle-trainings', { data: [] }, { data: [{ ...cycle, trainings: [] }] });
    expect(await getCycleTrainings()).toEqual([]);
    expect((await getCycleTrainings())[0].trainings).toEqual([]);
  });

  it('accepts a null frequency', async () => {
    fake.on('GET', '/diary/calendar/cycle-trainings', {
      data: [{ ...cycle, trainings: [{ ...training, frequency: null }] }],
    });
    expect((await getCycleTrainings())[0].trainings[0].frequency).toBeNull();
  });

  it.each([
    ['a body that is not a list', { cycles: [] }],
    ['a cycle without cycle_id', [{ ...cycle, cycle_id: undefined }]],
    ['a cycle without dates', [{ ...cycle, end_date: undefined }]],
    ['a training without template_id', [{ ...cycle, trainings: [{ ...training, template_id: undefined }] }]],
    ['a training with a string exercise_count', [{ ...cycle, trainings: [{ ...training, exercise_count: '8' }] }]],
    ['trainings that is not a list', [{ ...cycle, trainings: null }]],
  ])('rejects a 200 with %s as invalid_response', async (_label, body) => {
    fake.on('GET', '/diary/calendar/cycle-trainings', { data: body });
    const error = await rejection(getCycleTrainings());
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'invalid_response' });
  });
});

describe('cycle trainings scheduled_dates (UNSCH-02, UNSCH-14)', () => {
  const dates = [
    { date: '2026-12-07', has_executions: true, completed: true },
    { date: '2026-12-09', has_executions: false, completed: false },
  ];

  it('UNSCH-02: keeps scheduled_dates when present', async () => {
    fake.on('GET', '/diary/calendar/cycle-trainings', {
      data: [{ ...cycle, trainings: [{ ...training, scheduled_dates: dates }] }],
    });
    expect((await getCycleTrainings())[0].trainings[0].scheduled_dates).toEqual(dates);
  });

  it('UNSCH-14: accepts a response without scheduled_dates (old backend)', async () => {
    fake.on('GET', '/diary/calendar/cycle-trainings', { data: [cycle] });
    expect((await getCycleTrainings())[0].trainings[0].scheduled_dates).toBeUndefined();
  });

  it.each([
    ['not a list', 'x'],
    ['an item without has_executions', [{ date: '2026-12-07' }]],
    ['an item with a string has_executions', [{ date: '2026-12-07', has_executions: 'no' }]],
    ['an item without date', [{ has_executions: false, completed: false }]],
  ])('UNSCH-02: rejects scheduled_dates that is %s as invalid_response', async (_label, bad) => {
    fake.on('GET', '/diary/calendar/cycle-trainings', {
      data: [{ ...cycle, trainings: [{ ...training, scheduled_dates: bad }] }],
    });
    await expect(getCycleTrainings()).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});

describe('getAvailableTrainings (TRAIN-57)', () => {
  const availableBody = {
    date: '2026-12-04',
    templates: [
      { id: 21, template_id: 21, name: 'Inferior A', level: 2, cycle_id: 7, cycle_name: 'Ciclo Dezembro', cycle_template_id: 3, order: 1, frequency: null },
    ],
    scheduled_template_id: 21,
    scheduled_cycle_id: 7,
    scheduled_training: 'Inferior A',
    scheduled_has_executions: false, completed: false,
  };

  it('GETs /diary/calendar/available-trainings sending only the date as a parameter', async () => {
    fake.on('GET', '/diary/calendar/available-trainings', { data: availableBody });
    const result = await getAvailableTrainings('2026-12-04');

    expect(fake.calls).toHaveLength(1);
    const call = fake.calls[0];
    expect(call.method).toBe('GET');
    expect(call.url).toBe('http://api.test/api/diary/calendar/available-trainings');
    expect(call.params).toEqual({ date: '2026-12-04' });
    expect(result.scheduled_template_id).toBe(21);
    expect(result.scheduled_cycle_id).toBe(7);
    expect(result.templates[0]).toMatchObject({ template_id: 21, cycle_id: 7, order: 1, frequency: null });
  });

  it('accepts null scheduled_template_id and scheduled_cycle_id when nothing is scheduled', async () => {
    fake.on('GET', '/diary/calendar/available-trainings', {
      data: { ...availableBody, scheduled_template_id: null, scheduled_cycle_id: null, scheduled_training: null },
    });
    const result = await getAvailableTrainings('2026-12-04');
    expect(result.scheduled_template_id).toBeNull();
    expect(result.scheduled_cycle_id).toBeNull();
  });

  it.each([
    ['a string scheduled_template_id', { ...availableBody, scheduled_template_id: '21' }],
    ['a missing scheduled_cycle_id', { ...availableBody, scheduled_cycle_id: undefined }],
    ['templates that is not a list', { ...availableBody, templates: {} }],
    ['a template without cycle_id', { ...availableBody, templates: [{ ...availableBody.templates[0], cycle_id: undefined }] }],
    ['a missing date', { ...availableBody, date: undefined }],
  ])('rejects a 200 with %s as invalid_response', async (_label, body) => {
    fake.on('GET', '/diary/calendar/available-trainings', { data: body });
    const error = await rejection(getAvailableTrainings('2026-12-04'));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'invalid_response' });
  });
});

describe('scheduleTraining (TRAIN-58, TRAIN-60, TRAIN-61)', () => {
  const request = { training_date: '2026-12-04', template_id: 21, cycle_id: 7 };
  const scheduled = {
    message: 'Treino cadastrado com sucesso',
    schedule_id: 33,
    template_id: 21,
    template_name: 'Inferior A',
    training_date: '2026-12-04',
    cycle_id: 7,
    cycle_name: 'Ciclo Dezembro',
  };

  it('POSTs /diary/calendar/schedule with exactly {training_date, template_id, cycle_id} and returns schedule_id and training_date', async () => {
    fake.on('POST', '/diary/calendar/schedule', { data: scheduled });
    const result = await scheduleTraining({ ...request, extra: 1 } as typeof request);

    expect(fake.calls).toHaveLength(1);
    const call = fake.calls[0];
    expect(call.method).toBe('POST');
    expect(call.url).toBe('http://api.test/api/diary/calendar/schedule');
    expect(call.url).not.toContain('google_id');
    expect(call.params).toBeUndefined();
    expect(call.json).toEqual({ training_date: '2026-12-04', template_id: 21, cycle_id: 7 });
    expect(result).toEqual({ schedule_id: 33, training_date: '2026-12-04' });
  });

  it.each([
    ['a missing schedule_id', { ...scheduled, schedule_id: undefined }],
    ['a string schedule_id', { ...scheduled, schedule_id: '33' }],
    ['a missing training_date', { ...scheduled, training_date: undefined }],
    ['an empty body', null],
  ])('rejects a 200 with %s as invalid_response', async (_label, body) => {
    fake.on('POST', '/diary/calendar/schedule', { data: body });
    const error = await rejection(scheduleTraining(request));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'invalid_response' });
  });

  it.each([409, 400])('rejects a %i as AppApiError http with that status', async (status) => {
    fake.on('POST', '/diary/calendar/schedule', { status, data: { detail: 'x' } });
    const error = await rejection(scheduleTraining(request));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'http', status });
  });
});

describe('unscheduleTraining (UNSCH-07, UNSCH-10, UNSCH-11)', () => {
  it('UNSCH-07: sends DELETE /diary/calendar/schedule/<date> once, without google_id', async () => {
    fake.on('DELETE', '/diary/calendar/schedule/2026-12-07', { data: { message: 'Treino removido com sucesso' } });
    await unscheduleTraining('2026-12-07');

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].method).toBe('DELETE');
    expect(fake.calls[0].url).toBe('http://api.test/api/diary/calendar/schedule/2026-12-07');
    expect(fake.calls[0].url).not.toContain('google_id');
  });

  it('UNSCH-07: accepts any 2xx body', async () => {
    fake.on('DELETE', '/diary/calendar/schedule/2026-12-07', { status: 204, data: undefined });
    await expect(unscheduleTraining('2026-12-07')).resolves.toBeUndefined();
  });

  it.each(['2026-12-7', '07/12/2026', '2026-12-07/../x', '', '2026-12-07?a=1'])(
    'UNSCH-07: rejects %p without calling the API',
    async (date) => {
      await expect(unscheduleTraining(date)).rejects.toBeInstanceOf(AppApiError);
      expect(fake.calls).toHaveLength(0);
    },
  );

  it.each([409, 404, 500])('UNSCH-10/11: a %i arrives as AppApiError http with that status', async (status) => {
    fake.on('DELETE', '/diary/calendar/schedule/2026-12-07', { status, data: { detail: 'x' } });
    const error = await rejection(unscheduleTraining('2026-12-07'));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'http', status });
  });

  it('rejects a timeout as network', async () => {
    fake.on('DELETE', '/diary/calendar/schedule/2026-12-07', { timeout: true });
    await expect(unscheduleTraining('2026-12-07')).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('TOG-04: removing the record of one exercise', () => {
  const list = { data: [{ id: 91, exercise_id: 5 }, { id: 92, exercise_id: 6 }] };

  it('deletes only the record of that exercise', async () => {
    fake.on('GET', '/diary/exercise-executions', list);
    fake.on('DELETE', '/diary/exercise-executions/91', { data: {} });

    await deleteExecution(10, 5);

    expect(fake.calls.map((call) => `${call.method} ${call.url.split('/').pop()}`)).toEqual(['GET exercise-executions', 'DELETE 91']);
    expect(fake.calls[0].params).toEqual({ schedule_id: 10 });
  });

  it('asks for no deletion when the server holds nothing', async () => {
    fake.on('GET', '/diary/exercise-executions', { data: [] });

    await deleteExecution(10, 5);

    expect(fake.calls).toHaveLength(1);
  });

  it('counts a record already gone as removed and passes a refusal on', async () => {
    fake.on('GET', '/diary/exercise-executions', list, list);
    fake.on('DELETE', '/diary/exercise-executions/91', { status: 404 }, { status: 409 });

    await expect(deleteExecution(10, 5)).resolves.toBeUndefined();
    expect(await rejection(deleteExecution(10, 5))).toMatchObject({ kind: 'http', status: 409 });
  });
});

describe('LOAD-03, TOG-09: the record of the date survives parsing', () => {
  it('keeps `recorded`, and its absence on an older server', async () => {
    const day = (extra: object) => ({ data: { schedule_id: 10, training_type: 'A', date: '2026-12-04', exercises: [{ ...exercise, ...extra }] } });
    const recorded = { actual_weight: '40', sets_completed: 2 };
    fake.on('GET', '/diary/exercises/2026-12-04', day({ order: 1, recorded }), day({ order: 1 }));

    expect((await getDayExercises('2026-12-04')).exercises[0].recorded).toEqual(recorded);
    expect((await getDayExercises('2026-12-04')).exercises[0].recorded).toBeUndefined();
  });
});
