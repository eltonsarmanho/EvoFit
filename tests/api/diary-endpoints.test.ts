import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { getDayExercises, postExecution } from '@/services/endpoints/diary';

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
