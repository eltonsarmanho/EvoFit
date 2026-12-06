import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { evolutionKeys, useIntensity, useLoadSeries, useWeeklyLoad } from '@/features/evolution/queries';
import { AppApiError } from '@/services/api/errors';
import {
  getIntensity,
  getLoadSeries,
  getWeeklyLoad,
  type Intensity,
  type LoadSeries,
  type WeeklyLoad,
} from '@/services/endpoints/charts';
import { migrate } from '@/services/local-store/migrations';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;
let mockUserId: number | null = 7;

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: {
    getCurrent: () => (mockUserId === null ? null : { generation: 1, session: { user: { id: mockUserId } } }),
  },
}));
jest.mock('@/services/endpoints/charts', () => ({
  ...jest.requireActual('@/services/endpoints/charts'),
  getLoadSeries: jest.fn(),
  getIntensity: jest.fn(),
  getWeeklyLoad: jest.fn(),
}));

const loadMock = jest.mocked(getLoadSeries);
const intensityMock = jest.mocked(getIntensity);
const weeklyMock = jest.mocked(getWeeklyLoad);
const T0 = new Date('2026-12-04T12:00:00.000Z').getTime();

const load: LoadSeries = {
  data: [{ date: '2026-12-01', trimp_diario: 10, carga_aguda: 5, carga_cronica: 4, acwr: 1.2, status: 'optimal' }],
};
const load90: LoadSeries = {
  data: [{ date: '2026-09-01', trimp_diario: 99, carga_aguda: 50, carga_cronica: 40, acwr: null, status: 'unknown' }],
};
const intensity: Intensity = { distribution: [{ zona: 'Aeróbico Leve (Zona 2)', quantidade: 4 }] };
const intensity90: Intensity = { distribution: [{ zona: 'Limiar Anaeróbico (Zona 4)', quantidade: 9 }] };
const weekly: WeeklyLoad = { data: [{ date: '2026-11-30', zones: [{ zona: 'Aeróbico Leve (Zona 2)', trimp: 12 }] }] };
const weekly90: WeeklyLoad = { data: [{ date: '2026-09-07', zones: [{ zona: 'Limiar Anaeróbico (Zona 4)', trimp: 80 }] }] };

/** The three charts, to run the same rules on each. */
const charts = [
  { name: 'load', key: 'charts:calories-over-time', hook: useLoadSeries, mock: loadMock, body: load, body90: load90 },
  { name: 'intensity', key: 'charts:intensity-distribution', hook: useIntensity, mock: intensityMock, body: intensity, body90: intensity90 },
  { name: 'weekly', key: 'charts:training-load', hook: useWeeklyLoad, mock: weeklyMock, body: weekly, body90: weekly90 },
] as const;
type Chart = (typeof charts)[number];
const run = (chart: Chart, days: number, wrapperFn: typeof wrapper) =>
  renderHook(() => (chart.hook as (days: number) => ReturnType<typeof useLoadSeries>)(days), { wrapper: wrapperFn });

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(T0);
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockUserId = 7;
  client = new QueryClient();
  for (const chart of charts) (chart.mock as jest.Mock).mockReset();
  onlineManager.setOnline(true);
});
afterEach(() => {
  client.clear();
  jest.useRealTimers();
  mockDb.close();
});

describe.each(charts)('$name chart', (chart) => {
  const mock = chart.mock as jest.Mock;

  it('reads the period and stores the copy for the user under charts:<endpoint>:<days> (EVO-18)', async () => {
    mock.mockResolvedValue(chart.body);
    const { result } = await run(chart, 30, wrapper);

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(mock).toHaveBeenCalledWith(30);
    expect(result.current.data).toEqual({ data: chart.body, source: 'network', fetchedAt: T0 });
    expect(await getResponse(mockDb, '7', `${chart.key}:30`)).toEqual({ body: chart.body, fetchedAt: T0 });
    expect(await mockDb.all('SELECT user_id FROM response_cache')).toEqual([{ user_id: '7' }]);
  });

  it('30 and 90 days never share data: each period has its own key and copy (EVO-05)', async () => {
    mock.mockImplementation((days: number) => Promise.resolve(days === 90 ? chart.body90 : chart.body));
    await putResponse(mockDb, '7', `${chart.key}:90`, chart.body, T0 - 5000);
    const { result, rerender } = await renderHook(
      ({ days }: { days: number }) => (chart.hook as (days: number) => ReturnType<typeof useLoadSeries>)(days),
      { wrapper, initialProps: { days: 30 } },
    );
    await waitFor(() => expect(result.current.data?.data).toEqual(chart.body));

    await rerender({ days: 90 });

    // the 90-day key starts empty: the 30-day data never stands in for it while the answer is on the way
    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data?.data).toEqual(chart.body90));
    expect(result.current.data?.source).toBe('network');
    expect(mock).toHaveBeenCalledWith(30);
    expect(mock).toHaveBeenCalledWith(90);
    expect(client.getQueryData(evolutionKeys[chart.name](30))).toMatchObject({ data: chart.body });
    expect(client.getQueryData(evolutionKeys[chart.name](90))).toMatchObject({ data: chart.body90 });
    expect(await getResponse(mockDb, '7', `${chart.key}:30`)).toMatchObject({ body: chart.body });
    expect(await getResponse(mockDb, '7', `${chart.key}:90`)).toMatchObject({ body: chart.body90 });
  });

  it.each([
    ['network', new AppApiError('network')],
    ['a 503', new AppApiError('http', { status: 503 })],
  ])('falls back to the stored copy on %s with source cache (EVO-18)', async (_label, error) => {
    const storedAt = T0 - 60_000;
    await putResponse(mockDb, '7', `${chart.key}:30`, chart.body, storedAt);
    mock.mockRejectedValue(error);

    const { result } = await run(chart, 30, wrapper);

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ data: chart.body, source: 'cache', fetchedAt: storedAt });
  });

  it('offline, the copy of another period never stands in', async () => {
    onlineManager.setOnline(false);
    await putResponse(mockDb, '7', `${chart.key}:30`, chart.body, T0 - 1000);
    mock.mockRejectedValue(new AppApiError('network'));

    const { result } = await run(chart, 90, wrapper);

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
  });

  it('without a stored copy the network error goes on', async () => {
    mock.mockRejectedValue(new AppApiError('network'));
    const { result } = await run(chart, 30, wrapper);

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect((result.current.error as AppApiError).kind).toBe('network');
  });

  it.each([400, 403, 404, 422])('a %i never serves the stored copy and is not retried', async (status) => {
    await putResponse(mockDb, '7', `${chart.key}:30`, chart.body, T0 - 1000);
    mock.mockRejectedValue(new AppApiError('http', { status }));

    const { result } = await run(chart, 30, wrapper);

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it('an invalid response never serves the stored copy and nothing partial is stored (EVO-22)', async () => {
    await putResponse(mockDb, '7', `${chart.key}:30`, chart.body, T0 - 1000);
    mock.mockRejectedValue(new AppApiError('invalid_response'));

    const { result } = await run(chart, 30, wrapper);

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
    expect((result.current.error as AppApiError).kind).toBe('invalid_response');
    expect(await getResponse(mockDb, '7', `${chart.key}:30`)).toEqual({ body: chart.body, fetchedAt: T0 - 1000 });
  });

  it('a stored copy that fails validation is treated as no copy', async () => {
    await putResponse(mockDb, '7', `${chart.key}:30`, { data: 'x', distribution: 'x' }, T0 - 1000);
    mock.mockRejectedValue(new AppApiError('network'));

    const { result } = await run(chart, 30, wrapper);

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
  });

  it("another user's copy is never read (AD-004)", async () => {
    await putResponse(mockDb, '8', `${chart.key}:30`, chart.body, T0 - 1000);
    mock.mockRejectedValue(new AppApiError('network'));

    const { result } = await run(chart, 30, wrapper);

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
  });
});

describe('query keys carry only the chart and the period (EVO-05, EVO-17)', () => {
  it('has no value of the student', () => {
    expect(evolutionKeys.load(30)).toEqual(['charts', 'load', 30]);
    expect(evolutionKeys.intensity(90)).toEqual(['charts', 'intensity', 90]);
    expect(evolutionKeys.weekly(7)).toEqual(['charts', 'weekly', 7]);
  });
});
