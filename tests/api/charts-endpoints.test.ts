import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { getIntensity, getLoadSeries, getWeeklyLoad } from '@/services/endpoints/charts';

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

const loadBody = {
  period_days: 30,
  data: [
    { date: '2026-12-01', trimp_diario: 42.5, carga_aguda: 10.1, carga_cronica: 8, acwr: 1.26, status: 'optimal', extra: 1 },
    { date: '2026-12-02', trimp_diario: 0, carga_aguda: 0, carga_cronica: 0, acwr: null, status: 'unknown' },
  ],
};
const intensityBody = {
  period_days: 30,
  distribution: [
    { zona: 'Repouso ou Aquecimento leve (Zona 0)', quantidade: 0 },
    { zona: 'Recuperação Ativa (Zona 1)', quantidade: 3 },
  ],
};
const weeklyBody = {
  period_days: 90,
  group_by: 'week',
  data: [
    {
      date: '2026-11-30',
      zones: [
        { zona: 'Recuperação Ativa (Zona 1)', trimp: 12.5 },
        { zona: 'Aeróbico Leve (Zona 2)', trimp: 0 },
      ],
    },
  ],
};

describe('getLoadSeries (EVO-02)', () => {
  it('GETs /charts/calories-over-time with days and no google_id', async () => {
    fake.on('GET', '/charts/calories-over-time', { data: loadBody });
    const result = await getLoadSeries(30);

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].method).toBe('GET');
    expect(fake.calls[0].url).toBe('http://api.test/api/charts/calories-over-time');
    expect(fake.calls[0].params).toEqual({ days: 30 });
    expect(JSON.stringify(fake.calls[0].params)).not.toContain('google_id');
    expect(result.data[0]).toEqual({
      date: '2026-12-01',
      trimp_diario: 42.5,
      carga_aguda: 10.1,
      carga_cronica: 8,
      acwr: 1.26,
      status: 'optimal',
    });
  });

  it('accepts acwr null and an empty list', async () => {
    fake.on('GET', '/charts/calories-over-time', { data: loadBody }, { data: { period_days: 7, data: [] } });
    expect((await getLoadSeries(30)).data[1].acwr).toBeNull();
    expect((await getLoadSeries(7)).data).toEqual([]);
  });

  it.each(['low', 'moderate', 'high'])('keeps the status %s', async (status) => {
    fake.on('GET', '/charts/calories-over-time', {
      data: { data: [{ ...loadBody.data[0], status }] },
    });
    expect((await getLoadSeries(30)).data[0].status).toBe(status);
  });

  it('an unknown status falls to unknown', async () => {
    fake.on('GET', '/charts/calories-over-time', {
      data: { data: [{ ...loadBody.data[0], status: 'surprise' }] },
    });
    expect((await getLoadSeries(30)).data[0].status).toBe('unknown');
  });

  it('a date outside YYYY-MM-DD becomes invalid_response (EVO-22)', async () => {
    fake.on('GET', '/charts/calories-over-time', {
      data: { data: [{ date: 'abc', trimp_diario: 1, carga_aguda: 1, carga_cronica: 1, acwr: null, status: 'low' }] },
    });
    expect(((await rejection(getLoadSeries(30))) as AppApiError).kind).toBe('invalid_response');
  });

  it('an invalid body becomes invalid_response without exposing the body (EVO-22)', async () => {
    fake.on('GET', '/charts/calories-over-time', {
      data: { data: [{ date: '2026-12-01', trimp_diario: 'segredo-123', carga_aguda: 1, carga_cronica: 1, acwr: null, status: 'low' }] },
    });
    const error = (await rejection(getLoadSeries(30))) as AppApiError;
    expect(error).toBeInstanceOf(AppApiError);
    expect(error.kind).toBe('invalid_response');
    expect(JSON.stringify(error) + error.message).not.toContain('segredo-123');
  });
});

describe('getIntensity (EVO-03)', () => {
  it('GETs /charts/intensity-distribution with days and no google_id', async () => {
    fake.on('GET', '/charts/intensity-distribution', { data: intensityBody });
    const result = await getIntensity(90);

    expect(fake.calls[0].url).toBe('http://api.test/api/charts/intensity-distribution');
    expect(fake.calls[0].params).toEqual({ days: 90 });
    expect(JSON.stringify(fake.calls[0].params)).not.toContain('google_id');
    expect(result.distribution).toEqual(intensityBody.distribution);
  });

  it('accepts an empty distribution', async () => {
    fake.on('GET', '/charts/intensity-distribution', { data: { period_days: 7, distribution: [] } });
    expect((await getIntensity(7)).distribution).toEqual([]);
  });

  it('an invalid body becomes invalid_response (EVO-22)', async () => {
    fake.on('GET', '/charts/intensity-distribution', { data: { distribution: [{ zona: 'Zona 1' }] } });
    expect(((await rejection(getIntensity(30))) as AppApiError).kind).toBe('invalid_response');
  });
});

describe('getWeeklyLoad (EVO-04)', () => {
  it('GETs /charts/training-load with days and group_by=week and no google_id', async () => {
    fake.on('GET', '/charts/training-load', { data: weeklyBody });
    const result = await getWeeklyLoad(90);

    expect(fake.calls[0].url).toBe('http://api.test/api/charts/training-load');
    expect(fake.calls[0].params).toEqual({ days: 90, group_by: 'week' });
    expect(JSON.stringify(fake.calls[0].params)).not.toContain('google_id');
    expect(result.data).toEqual(weeklyBody.data);
  });

  it('accepts an empty list', async () => {
    fake.on('GET', '/charts/training-load', { data: { period_days: 7, group_by: 'week', data: [] } });
    expect((await getWeeklyLoad(7)).data).toEqual([]);
  });

  it('a week date outside YYYY-MM-DD becomes invalid_response (EVO-22)', async () => {
    fake.on('GET', '/charts/training-load', { data: { data: [{ date: 'abc', zones: [] }] } });
    expect(((await rejection(getWeeklyLoad(30))) as AppApiError).kind).toBe('invalid_response');
  });

  it('an invalid body becomes invalid_response (EVO-22)', async () => {
    fake.on('GET', '/charts/training-load', { data: { data: [{ date: '2026-11-30', zones: 'x' }] } });
    expect(((await rejection(getWeeklyLoad(30))) as AppApiError).kind).toBe('invalid_response');
  });
});
