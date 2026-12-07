import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { getCalendarMonth, getExecutions } from '@/services/endpoints/diary';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';

let fake: FakeAdapter;
beforeEach(() => {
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

const day = {
  date: '2026-12-02',
  scheduled_training: 'Treino A',
  has_workout_log: true,
  has_heart_rate_data: true,
  avg_hr: 140,
  max_hr: 171,
  intensity_zone: 'Zona 3',
  zone_color: '#ff0000',
  calories: 320.4,
};
const monthBody = {
  days: [day],
  summary: { total_days_scheduled: 8, total_activities: 5, total_workouts_logged: 0, completion_rate: 0 },
};

describe('getCalendarMonth (DIARY-01, DIARY-08)', () => {
  it('GETs /diary/calendar/month with year and month params and no google_id', async () => {
    fake.on('GET', '/diary/calendar/month', { data: monthBody });
    const result = await getCalendarMonth(2026, 12);

    expect(fake.calls).toHaveLength(1);
    const call = fake.calls[0];
    expect(call.method).toBe('GET');
    expect(call.url).toBe('http://api.test/api/diary/calendar/month');
    expect(call.params).toEqual({ year: 2026, month: 12 });
    expect(JSON.stringify(call.params)).not.toContain('google_id');
    expect(call.url).not.toContain('google_id');
    expect(result.days[0]).toMatchObject({
      date: '2026-12-02',
      scheduled_training: 'Treino A',
      has_heart_rate_data: true,
      avg_hr: 140,
      max_hr: 171,
      intensity_zone: 'Zona 3',
      calories: 320.4,
    });
  });

  it('drops zone_color and has_workout_log from the result (DIARY-08)', async () => {
    fake.on('GET', '/diary/calendar/month', { data: monthBody });
    const result = await getCalendarMonth(2026, 12);
    expect(result.days[0]).not.toHaveProperty('zone_color');
    expect(result.days[0]).not.toHaveProperty('has_workout_log');
    expect(JSON.stringify(result)).not.toContain('#ff0000');
  });

  it('keeps the recorded conclusion of a date (DONE-06)', async () => {
    fake.on('GET', '/diary/calendar/month', { data: { days: [{ date: '2026-12-02', completed: true }] } });
    expect((await getCalendarMonth(2026, 12)).days[0].completed).toBe(true);
  });

  it('keeps only the used summary fields', async () => {
    fake.on('GET', '/diary/calendar/month', { data: monthBody });
    const result = await getCalendarMonth(2026, 12);
    expect(result.summary).toEqual({ total_days_scheduled: 8, total_activities: 5 });
  });

  it('accepts a partial summary, a missing summary and null day fields', async () => {
    const bare = { date: '2026-12-03', scheduled_training: null, avg_hr: null, max_hr: null, intensity_zone: null, calories: null };
    fake.on(
      'GET',
      '/diary/calendar/month',
      { data: { days: [bare], summary: { total_activities: 2 } } },
      { data: { days: [] } },
    );
    expect((await getCalendarMonth(2026, 12)).summary).toEqual({ total_activities: 2 });
    expect((await getCalendarMonth(2026, 11)).days).toEqual([]);
  });

  it.each([
    ['a missing days', { summary: {} }],
    ['days not being a list', { days: null }],
    ['a malformed date', { days: [{ ...day, date: '02/12/2026' }] }],
    ['a day without date', { days: [{ ...day, date: undefined }] }],
    ['an empty body', null],
  ])('rejects a 200 with %s as invalid_response', async (_label, body) => {
    fake.on('GET', '/diary/calendar/month', { data: body });
    const error = await rejection(getCalendarMonth(2026, 12));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'invalid_response' });
  });

  it.each([400, 404, 500, 503])('turns a %i into AppApiError http with that status', async (status) => {
    fake.on('GET', '/diary/calendar/month', { status, data: { detail: 'x' } });
    const error = await rejection(getCalendarMonth(2026, 12));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'http', status });
  });

  it('turns a connection failure into AppApiError network', async () => {
    fake.on('GET', '/diary/calendar/month', { networkError: true });
    expect(await rejection(getCalendarMonth(2026, 12))).toMatchObject({ kind: 'network' });
  });
});

describe('getExecutions (DIARY-15)', () => {
  const rows = [
    { id: 1, schedule_id: 10, exercise_id: 5, actual_weight: '40-45kg', sets_completed: 3, executed_at: 'x', exercise_name: 'Supino' },
    { id: 2, schedule_id: 10, exercise_id: 6, actual_weight: null, sets_completed: null },
    { id: 3, schedule_id: 10, exercise_id: 7, actual_weight: '', sets_completed: 4 },
  ];

  it('GETs /diary/exercise-executions with schedule_id and no google_id', async () => {
    fake.on('GET', '/diary/exercise-executions', { data: rows });
    const result = await getExecutions(10);

    const call = fake.calls[0];
    expect(call.url).toBe('http://api.test/api/diary/exercise-executions');
    expect(call.params).toEqual({ schedule_id: 10 });
    expect(call.url).not.toContain('google_id');
    expect(result).toHaveLength(3);
  });

  it('accepts null weight and sets, keeps empty weight, and ignores extra fields', async () => {
    fake.on('GET', '/diary/exercise-executions', { data: rows });
    const result = await getExecutions(10);

    expect(result[0]).toEqual({ exercise_id: 5, actual_weight: '40-45kg', sets_completed: 3 });
    expect(result[1]).toMatchObject({ exercise_id: 6, actual_weight: null, sets_completed: null });
    expect(result[2]).toMatchObject({ exercise_id: 7, actual_weight: '' });
    expect(result[0]).not.toHaveProperty('exercise_name');
  });

  it('an empty list is valid', async () => {
    fake.on('GET', '/diary/exercise-executions', { data: [] });
    expect(await getExecutions(10)).toEqual([]);
  });

  it.each([
    ['an item without exercise_id', [{ actual_weight: '40kg', sets_completed: 3 }]],
    ['a body that is not a list', { items: [] }],
    ['a string exercise_id', [{ exercise_id: '5' }]],
  ])('rejects %s as invalid_response', async (_label, body) => {
    fake.on('GET', '/diary/exercise-executions', { data: body });
    expect(await rejection(getExecutions(10))).toMatchObject({ kind: 'invalid_response' });
  });

  it.each([404, 500])('turns a %i into AppApiError http', async (status) => {
    fake.on('GET', '/diary/exercise-executions', { status });
    expect(await rejection(getExecutions(10))).toMatchObject({ kind: 'http', status });
  });
});
