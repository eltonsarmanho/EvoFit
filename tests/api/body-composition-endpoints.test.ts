import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { createMeasurement, deleteMeasurement, getBodyHistory, updateMeasurement } from '@/services/endpoints/body-composition';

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

const fullMeasurement = {
  id: 9,
  student_id: 3,
  measurement_date: '2026-12-01',
  weight: 72.5,
  body_fat_percentage: 18.2,
  muscle_mass: 33.1,
  waist_circumference: 80,
  bmi: 22.4,
  created_at: '2026-12-01T10:00:00',
};
const sparseMeasurement = {
  id: 8,
  measurement_date: '2026-11-01',
  weight: null,
  body_fat_percentage: null,
  muscle_mass: null,
  waist_circumference: null,
};

describe('getBodyHistory (EVO-08, EVO-09)', () => {
  it('GETs /body-composition/history with limit 50 and no google_id', async () => {
    fake.on('GET', '/body-composition/history', {
      data: {
        total: 2,
        measurements: [fullMeasurement, sparseMeasurement],
        weight_trend: 'up',
        latest_weight: 72.5,
        weight_change: 1.5,
      },
    });
    const result = await getBodyHistory();

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].method).toBe('GET');
    expect(fake.calls[0].url).toBe('http://api.test/api/body-composition/history');
    expect(fake.calls[0].params).toEqual({ limit: 50 });
    expect(JSON.stringify(fake.calls[0].params)).not.toContain('google_id');
    expect(result.measurements[0]).toEqual({
      id: 9,
      measurement_date: '2026-12-01',
      weight: 72.5,
      body_fat_percentage: 18.2,
      muscle_mass: 33.1,
      waist_circumference: 80,
      bmi: 22.4,
    });
    expect(result.measurements[1].weight).toBeNull();
    expect(result).toMatchObject({ total: 2, weight_trend: 'up', latest_weight: 72.5, weight_change: 1.5 });
  });

  it('accepts an empty history with null statistics', async () => {
    fake.on('GET', '/body-composition/history', {
      data: { total: 0, measurements: [], weight_trend: null, latest_weight: null, weight_change: null },
    });
    expect(await getBodyHistory()).toEqual({
      total: 0,
      measurements: [],
      weight_trend: null,
      latest_weight: null,
      weight_change: null,
    });
  });

  it('an unknown trend reads as null', async () => {
    fake.on('GET', '/body-composition/history', {
      data: { total: 0, measurements: [], weight_trend: 'sideways', latest_weight: null, weight_change: null },
    });
    expect((await getBodyHistory()).weight_trend).toBeNull();
  });

  it('an invalid body becomes invalid_response (EVO-22)', async () => {
    fake.on('GET', '/body-composition/history', {
      data: { total: 1, measurements: [{ id: 'x', measurement_date: '2026-12-01' }], weight_trend: null },
    });
    const error = (await rejection(getBodyHistory())) as AppApiError;
    expect(error).toBeInstanceOf(AppApiError);
    expect(error.kind).toBe('invalid_response');
  });

  it('a measurement date outside YYYY-MM-DD becomes invalid_response (EVO-22)', async () => {
    fake.on('GET', '/body-composition/history', {
      data: { total: 1, measurements: [{ id: 1, measurement_date: 'abc', weight: 70 }], weight_trend: null },
    });
    expect(((await rejection(getBodyHistory())) as AppApiError).kind).toBe('invalid_response');
  });

  it('a 404 arrives as AppApiError http with status 404 (AD-003)', async () => {
    fake.on('GET', '/body-composition/history', { status: 404, data: { detail: 'Usuário não encontrado' } });
    expect(await rejection(getBodyHistory())).toMatchObject({ kind: 'http', status: 404 });
  });
});

describe('createMeasurement (EVO-14, EVO-16)', () => {
  it('POSTs only the informed fields, without google_id, and accepts 201', async () => {
    fake.on('POST', '/body-composition', { status: 201, data: { id: 10 } });
    await expect(createMeasurement({ measurement_date: '2026-12-06', weight: 72.5 })).resolves.toBeUndefined();

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].url).toBe('http://api.test/api/body-composition');
    expect(fake.calls[0].json).toEqual({ measurement_date: '2026-12-06', weight: 72.5 });
    expect(fake.calls[0].data as string).not.toContain('google_id');
  });

  it('sends the optional fields when informed', async () => {
    fake.on('POST', '/body-composition', { status: 201 });
    await createMeasurement({
      measurement_date: '2026-12-06',
      weight: 72.5,
      body_fat_percentage: 18,
      waist_circumference: 80.5,
    });
    expect(fake.calls[0].json).toEqual({
      measurement_date: '2026-12-06',
      weight: 72.5,
      body_fat_percentage: 18,
      waist_circumference: 80.5,
    });
  });

  it('keeps a zero optional value (0 is informed, not absent)', async () => {
    fake.on('POST', '/body-composition', { status: 201 });
    await createMeasurement({ measurement_date: '2026-12-06', weight: 70, waist_circumference: 0 });
    expect(fake.calls[0].json).toEqual({ measurement_date: '2026-12-06', weight: 70, waist_circumference: 0 });
  });

  it.each([404, 422])('rejects a %i as AppApiError http with that status', async (status) => {
    fake.on('POST', '/body-composition', { status, data: { detail: 'x' } });
    expect(await rejection(createMeasurement({ measurement_date: '2026-12-06', weight: 70 }))).toMatchObject({
      kind: 'http',
      status,
    });
  });

  it('a network failure arrives as AppApiError network', async () => {
    fake.on('POST', '/body-composition', { networkError: true });
    expect(await rejection(createMeasurement({ measurement_date: '2026-12-06', weight: 70 }))).toMatchObject({
      kind: 'network',
    });
  });
});

describe('updateMeasurement (ECL-10)', () => {
  it('PUTs exactly the patch to /body-composition/{id}, with null and bmi null, and no google_id', async () => {
    fake.on('PUT', '/body-composition/9', { status: 200, data: { id: 9 } });
    await expect(
      updateMeasurement(9, { weight: 71.5, body_fat_percentage: null, waist_circumference: 79, bmi: null }),
    ).resolves.toBeUndefined();

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].method).toBe('PUT');
    expect(fake.calls[0].url).toBe('http://api.test/api/body-composition/9');
    expect(fake.calls[0].json).toEqual({ weight: 71.5, body_fat_percentage: null, waist_circumference: 79, bmi: null });
    expect(fake.calls[0].data as string).not.toContain('google_id');
  });

  it('writes none of the values to the console, success or failure (ECL-15)', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      jest.spyOn(console, method).mockImplementation(() => undefined),
    );
    fake.on('PUT', '/body-composition/9', { status: 200 });
    await updateMeasurement(9, { weight: 71.5 });
    fake.on('PUT', '/body-composition/8', { status: 422, data: { detail: 'x' } });
    await rejection(updateMeasurement(8, { weight: 71.5 }));

    expect(JSON.stringify(spies.flatMap((spy) => spy.mock.calls))).not.toContain('71.5');
    spies.forEach((spy) => spy.mockRestore());
  });

  it('sends only the date when only the date changed, and drops undefined fields', async () => {
    fake.on('PUT', '/body-composition/9', { status: 200 });
    await updateMeasurement(9, { measurement_date: '2026-12-02', weight: undefined });
    expect(fake.calls[0].json).toEqual({ measurement_date: '2026-12-02' });
  });

  it('keeps a zero value (0 is informed, not absent)', async () => {
    fake.on('PUT', '/body-composition/9', { status: 200 });
    await updateMeasurement(9, { waist_circumference: 0 });
    expect(fake.calls[0].json).toEqual({ waist_circumference: 0 });
  });

  it.each([404, 422])('rejects a %i as AppApiError http with that status', async (status) => {
    fake.on('PUT', '/body-composition/9', { status, data: { detail: 'x' } });
    expect(await rejection(updateMeasurement(9, { weight: 70 }))).toMatchObject({ kind: 'http', status });
  });

  it('a network failure arrives as AppApiError network', async () => {
    fake.on('PUT', '/body-composition/9', { networkError: true });
    expect(await rejection(updateMeasurement(9, { weight: 70 }))).toMatchObject({ kind: 'network' });
  });
});

describe('deleteMeasurement (ECL-12)', () => {
  it('DELETEs /body-composition/{id} with only the numeric id in the route and accepts 204', async () => {
    fake.on('DELETE', '/body-composition/9', { status: 204 });
    await expect(deleteMeasurement(9)).resolves.toBeUndefined();

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].method).toBe('DELETE');
    expect(fake.calls[0].url).toBe('http://api.test/api/body-composition/9');
    expect(fake.calls[0].params).toBeUndefined();
    expect(JSON.stringify(fake.calls[0])).not.toContain('google_id');
  });

  it.each([404, 422])('rejects a %i as AppApiError http with that status', async (status) => {
    fake.on('DELETE', '/body-composition/9', { status, data: { detail: 'x' } });
    expect(await rejection(deleteMeasurement(9))).toMatchObject({ kind: 'http', status });
  });
});
