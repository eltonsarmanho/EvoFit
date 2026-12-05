import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { getCalendarMonth } from '@/services/endpoints/diary';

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
