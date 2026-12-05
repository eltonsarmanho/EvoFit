import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { isValidIsoDate, useDayExercises } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import { getDayExercises, type DayExercises } from '@/services/endpoints/diary';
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
}));

const getDay = jest.mocked(getDayExercises);
const T0 = new Date('2026-12-04T12:00:00.000Z').getTime();

const day: DayExercises = {
  schedule_id: 10,
  training_type: 'Treino A',
  date: '2026-12-04',
  exercises: [
    {
      id: 1,
      exercise_name: 'Supino',
      category: 'Peito',
      details: '45seg de Descanso',
      weight: '40-42.5-45kg',
      last_session_weight: null,
      last_session_date: null,
      planned_sets: 3,
      planned_reps: '12-10-8',
      urls: null,
      order: 1,
    },
  ],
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
  onlineManager.setOnline(true);
});
afterEach(() => {
  jest.useRealTimers();
  mockDb.close();
});

describe('TRAIN-02: invalid date', () => {
  it.each(['2026-13-01', '2026-02-30', 'abc', '2026-1-1', '', '2026-12-04T10:00'])(
    'resolves invalid without calling the API for %j',
    async (date) => {
      const { result } = await renderHook(() => useDayExercises(date), { wrapper: wrapper() });

      await waitFor(() => expect(result.current.data).toEqual({ status: 'invalid' }));
      expect(getDay).not.toHaveBeenCalled();
      expect(await mockDb.all('SELECT * FROM response_cache')).toEqual([]);
    },
  );

  it('accepts real calendar dates, including a leap day', () => {
    expect(isValidIsoDate('2026-12-04')).toBe(true);
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
  });
});

describe('TRAIN-01: with network', () => {
  it('returns source network with the data and stores the response for the current user only', async () => {
    getDay.mockResolvedValue(day);

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ status: 'ok', data: day, source: 'network', fetchedAt: T0 });
    expect(getDay).toHaveBeenCalledWith('2026-12-04');
    expect(await getResponse(mockDb, '7', 'exercises:2026-12-04')).toEqual({ body: day, fetchedAt: T0 });
    expect(await mockDb.all('SELECT user_id FROM response_cache')).toEqual([{ user_id: '7' }]);
  });
});

describe('TRAIN-21: network down with stored response', () => {
  it('returns source cache with the stored data and its fetchedAt', async () => {
    const storedAt = T0 - 3_600_000;
    await putResponse(mockDb, '7', 'exercises:2026-12-04', day, storedAt);
    getDay.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ status: 'ok', data: day, source: 'cache', fetchedAt: storedAt });
  });

  it('still runs while the device is offline (networkMode always)', async () => {
    onlineManager.setOnline(false);
    await putResponse(mockDb, '7', 'exercises:2026-12-04', day, T0 - 1000);
    getDay.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toMatchObject({ status: 'ok', source: 'cache' }));
    expect(getDay).toHaveBeenCalled();
  });

  it('a server error (5xx) also falls back to the stored response', async () => {
    await putResponse(mockDb, '7', 'exercises:2026-12-04', day, T0 - 1000);
    getDay.mockRejectedValue(new AppApiError('http', { status: 503 }));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toMatchObject({ source: 'cache' }));
  });
});

describe('TRAIN-21: a client error never serves the stored response', () => {
  it.each([400, 403, 422])('%i with a stored copy is an error, not the stored copy', async (status) => {
    await putResponse(mockDb, '7', 'exercises:2026-12-04', day, T0 - 1000);
    getDay.mockRejectedValue(new AppApiError('http', { status }));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
    expect((result.current.error as AppApiError).status).toBe(status);
    expect(getDay).toHaveBeenCalledTimes(1);
  });

  it('404 with a stored copy resolves none (TRAIN-03), never the stored copy', async () => {
    await putResponse(mockDb, '7', 'exercises:2026-12-04', day, T0 - 1000);
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toEqual({ status: 'none' }));
    expect(getDay).toHaveBeenCalledTimes(1);
  });
});

describe('TRAIN-22: network down without stored response', () => {
  it('fails with the network error', async () => {
    getDay.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.error).toBeInstanceOf(AppApiError);
    expect((result.current.error as AppApiError).kind).toBe('network');
  });

  it('TRAIN-18: a response stored by another user is never used', async () => {
    await putResponse(mockDb, '8', 'exercises:2026-12-04', day, T0 - 1000);
    getDay.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
  });

  it('a response that fails validation is an error even when a stored response exists (no partial data)', async () => {
    await putResponse(mockDb, '7', 'exercises:2026-12-04', day, T0 - 1000);
    getDay.mockRejectedValue(new AppApiError('invalid_response'));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect((result.current.error as AppApiError).kind).toBe('invalid_response');
    expect(result.current.data).toBeUndefined();
  });
});

describe('TRAIN-03: 404', () => {
  it('resolves none, is not retried and nothing is stored', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));

    const { result } = await renderHook(() => useDayExercises('2026-12-04'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toEqual({ status: 'none' }));
    expect(getDay).toHaveBeenCalledTimes(1);
    expect(await mockDb.all('SELECT * FROM response_cache')).toEqual([]);
  });
});
