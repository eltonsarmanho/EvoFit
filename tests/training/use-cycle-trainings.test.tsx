import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { prefetchToday, useAvailableTrainings, useCycleTrainings } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import {
  getAvailableTrainings,
  getCycleTrainings,
  getDayExercises,
  type AvailableTrainings,
  type CycleTrainings,
  type DayExercises,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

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
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getDayExercises: jest.fn(),
  getCycleTrainings: jest.fn(),
  getAvailableTrainings: jest.fn(),
}));

const getDay = jest.mocked(getDayExercises);
const getCycles = jest.mocked(getCycleTrainings);
const getAvailable = jest.mocked(getAvailableTrainings);
// Local noon, so the local calendar date is 2026-12-04 in any time zone.
const T0 = new Date(2026, 11, 4, 12, 0, 0).getTime();

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo 1',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [{ template_id: 5, name: 'Treino A', level: 1, frequency: '3x', exercise_count: 8, scheduled_count: 2 }],
  },
];

const available: AvailableTrainings = {
  date: '2026-12-04',
  templates: [{ template_id: 5, name: 'Treino A', level: 1, cycle_id: 3, cycle_name: 'Ciclo 1', order: 1, frequency: '3x' }],
  scheduled_template_id: null,
  scheduled_cycle_id: null,
};

const day: DayExercises = {
  schedule_id: 10,
  training_type: 'Treino A',
  date: '2026-12-04',
  exercises: [],
};

function wrapper() {
  const client = new QueryClient();
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(T0);
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockUserId = 7;
  getDay.mockReset();
  getCycles.mockReset();
  getAvailable.mockReset();
});
afterEach(() => {
  jest.useRealTimers();
  mockDb.close();
});

describe('TRAIN-20: prefetchToday', () => {
  it("fetches today's workout and stores it for the given user", async () => {
    getDay.mockResolvedValue(day);

    await prefetchToday('7');

    expect(getDay).toHaveBeenCalledWith('2026-12-04');
    expect(await getResponse(mockDb, '7', 'exercises:2026-12-04')).toEqual({ body: day, fetchedAt: T0 });
    expect(await mockDb.all('SELECT user_id FROM response_cache')).toEqual([{ user_id: '7' }]);
  });

  it('ignores a 404 without error and stores nothing', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));

    await expect(prefetchToday('7')).resolves.toBeUndefined();

    expect(await mockDb.all('SELECT * FROM response_cache')).toEqual([]);
  });

  it('a network failure is also silent: it is only a background warm-up', async () => {
    getDay.mockRejectedValue(new AppApiError('network'));

    await expect(prefetchToday('7')).resolves.toBeUndefined();

    expect(await mockDb.all('SELECT * FROM response_cache')).toEqual([]);
  });
});

describe('TRAIN-52, TRAIN-55, TRAIN-56: useCycleTrainings', () => {
  it('with network returns the new list as network and stores it', async () => {
    getCycles.mockResolvedValue(cycles);

    const { result } = await renderHook(() => useCycleTrainings(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ status: 'ok', data: cycles, source: 'network', fetchedAt: T0 });
    expect(await getResponse(mockDb, '7', 'cycle-trainings')).toEqual({ body: cycles, fetchedAt: T0 });
  });

  it('without network but with a stored list returns it as cache with its fetchedAt', async () => {
    const storedAt = T0 - 7_200_000;
    await putResponse(mockDb, '7', 'cycle-trainings', cycles, storedAt);
    getCycles.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useCycleTrainings(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ status: 'ok', data: cycles, source: 'cache', fetchedAt: storedAt });
  });

  it('a server error with a stored list also returns the stored list', async () => {
    await putResponse(mockDb, '7', 'cycle-trainings', cycles, T0 - 1000);
    getCycles.mockRejectedValue(new AppApiError('http', { status: 500 }));

    const { result } = await renderHook(() => useCycleTrainings(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toMatchObject({ source: 'cache' }));
  });

  it('without network and without a stored list is an error', async () => {
    getCycles.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useCycleTrainings(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect((result.current.error as AppApiError).kind).toBe('network');
  });

  it.each([400, 403, 404, 422])('TRAIN-55: a %i never serves the stored list; it is an error', async (status) => {
    await putResponse(mockDb, '7', 'cycle-trainings', cycles, T0 - 1000);
    getCycles.mockRejectedValue(new AppApiError('http', { status }));

    const { result } = await renderHook(() => useCycleTrainings(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
    expect((result.current.error as AppApiError).status).toBe(status);
    expect(getCycles).toHaveBeenCalledTimes(1);
  });

  it('TRAIN-18: a list stored by another user is not used', async () => {
    await putResponse(mockDb, '8', 'cycle-trainings', cycles, T0 - 1000);
    getCycles.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useCycleTrainings(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
  });
});

describe('TRAIN-54: empty list', () => {
  it('resolves empty', async () => {
    getCycles.mockResolvedValue([]);

    const { result } = await renderHook(() => useCycleTrainings(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ status: 'empty', data: [], source: 'network', fetchedAt: T0 });
  });
});

describe('TRAIN-57: useAvailableTrainings', () => {
  it('reads the day, stores it under available:<date> and falls back to it without network', async () => {
    getAvailable.mockResolvedValueOnce(available);
    const first = await renderHook(() => useAvailableTrainings('2026-12-04'), { wrapper: wrapper() });
    await waitFor(() => expect(first.result.current.data).toBeDefined());
    expect(first.result.current.data).toEqual({ data: available, source: 'network', fetchedAt: T0 });
    expect(getAvailable).toHaveBeenCalledWith('2026-12-04');
    expect(await getResponse(mockDb, '7', 'available:2026-12-04')).toEqual({ body: available, fetchedAt: T0 });

    getAvailable.mockRejectedValue(new AppApiError('network'));
    const second = await renderHook(() => useAvailableTrainings('2026-12-04'), { wrapper: wrapper() });
    await waitFor(() => expect(second.result.current.data).toBeDefined());
    expect(second.result.current.data).toEqual({ data: available, source: 'cache', fetchedAt: T0 });
  });

  it('TRAIN-02: an invalid date never calls the API', async () => {
    const { result } = await renderHook(() => useAvailableTrainings('2026-02-30'), { wrapper: wrapper() });

    expect(result.current.fetchStatus).toBe('idle');
    expect(getAvailable).not.toHaveBeenCalled();
  });
});
