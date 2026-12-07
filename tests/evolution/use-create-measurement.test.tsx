import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useBodyHistory } from '@/features/evolution/queries';
import { MEASUREMENT_MESSAGES, useCreateMeasurement } from '@/features/evolution/use-create-measurement';
import { isOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import { createMeasurement, getBodyHistory, type BodyHistory } from '@/services/endpoints/body-composition';
import { migrate } from '@/services/local-store/migrations';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn() }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/services/endpoints/body-composition', () => ({
  ...jest.requireActual('@/services/endpoints/body-composition'),
  createMeasurement: jest.fn(),
  getBodyHistory: jest.fn(),
}));

const create = jest.mocked(createMeasurement);
const history = jest.mocked(getBodyHistory);
const online = jest.mocked(isOnline);

const REQUEST = { measurement_date: '2026-12-06', weight: 72.5 };
const before: BodyHistory = {
  total: 1,
  measurements: [{ id: 1, measurement_date: '2026-11-01', weight: 70, body_fat_percentage: null, muscle_mass: null, waist_circumference: null }],
  weight_trend: null,
  latest_weight: 70,
  weight_change: null,
};
const after: BodyHistory = {
  total: 2,
  measurements: [{ id: 2, ...REQUEST, body_fat_percentage: null, muscle_mass: null, waist_circumference: null }, before.measurements[0]],
  weight_trend: 'up',
  latest_weight: 72.5,
  weight_change: 2.5,
};

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient();
  online.mockReturnValue(true);
  create.mockReset();
  history.mockReset();
  history.mockResolvedValue(before);
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

describe('useCreateMeasurement (EVO-14..17)', () => {
  it('success: one call, the message only after the 2xx, and the history reloaded (EVO-14)', async () => {
    const gate = deferred<void>();
    create.mockReturnValue(gate.promise);
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(before));
    const { result } = await renderHook(() => useCreateMeasurement(), { wrapper });
    history.mockResolvedValue(after);

    let outcome: Awaited<ReturnType<typeof result.current.register>> | undefined;
    let call!: Promise<void>;
    await act(async () => {
      call = result.current.register(REQUEST).then((value) => {
        outcome = value;
      });
    });
    expect(outcome).toBeUndefined();
    expect(result.current.pending).toBe(true);
    gate.resolve();
    await act(async () => {
      await call;
    });

    expect(outcome).toEqual({ ok: true, message: 'Medição registrada.' });
    expect(result.current.pending).toBe(false);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(REQUEST);
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(after));
    expect(reader.result.current.data?.source).toBe('network');
  });

  it('reports success at the 2xx while the history reload is still running (EVO-14)', async () => {
    create.mockResolvedValue(undefined);
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(before));
    const { result } = await renderHook(() => useCreateMeasurement(), { wrapper });
    const reload = deferred<BodyHistory>();
    history.mockReturnValue(reload.promise);

    let outcome: Awaited<ReturnType<typeof result.current.register>> | undefined;
    await act(async () => {
      outcome = await result.current.register(REQUEST);
    });

    expect(outcome).toEqual({ ok: true, message: 'Medição registrada.' });
    expect(result.current.pending).toBe(false);
    expect(history).toHaveBeenCalledTimes(2);
    await act(async () => {
      reload.resolve(after);
    });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(after));
  });

  it('success drops the stored copy: a failed reload never shows the old history (EVO-14)', async () => {
    create.mockResolvedValue(undefined);
    await putResponse(mockDb, '7', 'body-composition:history', before, 1);
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data).toBeDefined());
    const { result } = await renderHook(() => useCreateMeasurement(), { wrapper });
    history.mockRejectedValue(new AppApiError('network'));

    await act(async () => {
      await result.current.register(REQUEST);
    });

    expect(await getResponse(mockDb, '7', 'body-composition:history')).toBeNull();
  });

  it.each([
    ['404', new AppApiError('http', { status: 404 }), 'no_profile', 'Seu perfil de aluno ainda não foi criado. Fale com seu treinador.'],
    ['422', new AppApiError('http', { status: 422 }), 'invalid', 'Confira os valores informados.'],
    ['network', new AppApiError('network'), 'error', 'Não foi possível registrar a medição. Tente de novo.'],
    ['a 500', new AppApiError('http', { status: 500 }), 'error', 'Não foi possível registrar a medição. Tente de novo.'],
  ])('%s: the exact message, no success, history and copy untouched (EVO-15, EVO-16)', async (_name, error, reason, message) => {
    create.mockRejectedValue(error);
    await putResponse(mockDb, '7', 'body-composition:history', before, 1);
    const { result } = await renderHook(() => useCreateMeasurement(), { wrapper });

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.register(REQUEST);
    });

    expect(outcome).toEqual({ ok: false, reason, message });
    expect(result.current.pending).toBe(false);
    expect(history).not.toHaveBeenCalled();
    expect(await getResponse(mockDb, '7', 'body-composition:history')).toMatchObject({ body: before });
  });

  it('a second tap during the call is ignored (EVO-14)', async () => {
    const gate = deferred<void>();
    create.mockReturnValue(gate.promise);
    const { result } = await renderHook(() => useCreateMeasurement(), { wrapper });

    const outcomes: unknown[] = [];
    await act(async () => {
      void result.current.register(REQUEST).then((value) => outcomes.push(value));
      void result.current.register(REQUEST).then((value) => outcomes.push(value));
    });
    expect(outcomes).toEqual([{ ok: false, reason: 'busy' }]);
    await act(async () => {
      gate.resolve();
    });
    await waitFor(() => expect(outcomes).toHaveLength(2));

    expect(create).toHaveBeenCalledTimes(1);
  });

  it('offline: no call at all and the message of the spec (EVO-15)', async () => {
    online.mockReturnValue(false);
    const { result } = await renderHook(() => useCreateMeasurement(), { wrapper });

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.register(REQUEST);
    });

    expect(outcome).toEqual({ ok: false, reason: 'offline', message: 'Registrar precisa de internet.' });
    expect(create).not.toHaveBeenCalled();
    expect(MEASUREMENT_MESSAGES.offline).toBe('Registrar precisa de internet.');
  });

  it('nothing of the payload reaches a query key, a log or the local database (EVO-17)', async () => {
    create.mockResolvedValue(undefined);
    const spies = (['log', 'warn', 'error', 'info'] as const).map((method) => jest.spyOn(console, method).mockImplementation());
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data).toBeDefined());
    const { result } = await renderHook(() => useCreateMeasurement(), { wrapper });
    await act(async () => {
      await result.current.register({ ...REQUEST, weight: 71.123, waist_circumference: 83.456 });
    });

    const keys = JSON.stringify(client.getQueryCache().getAll().map((query) => query.queryKey));
    expect(keys).not.toMatch(/71\.123|83\.456/);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(JSON.stringify(await mockDb.all('SELECT * FROM response_cache'))).not.toMatch(/71\.123|83\.456/);
    expect(JSON.stringify(spies.flatMap((spy) => spy.mock.calls))).not.toMatch(/71\.123|83\.456/);
    spies.forEach((spy) => spy.mockRestore());
  });
});

describe('useBodyHistory (EVO-18)', () => {
  it('stores the copy under body-composition:history and falls back to it on a 5xx, never on a 404', async () => {
    const first = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(first.result.current.data?.source).toBe('network'));
    expect(await getResponse(mockDb, '7', 'body-composition:history')).toMatchObject({ body: before });

    client.clear();
    history.mockRejectedValue(new AppApiError('http', { status: 503 }));
    const second = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(second.result.current.data?.source).toBe('cache'));
    expect(second.result.current.data?.data).toEqual(before);

    client.clear();
    history.mockRejectedValue(new AppApiError('http', { status: 404 }));
    const third = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(third.result.current.isError).toBe(true));
    expect(third.result.current.data).toBeUndefined();
  });
});

describe('useCreateMeasurement: a read already on its way', () => {
  it('does not put the old list back in the stored copy after the new measurement is confirmed', async () => {
    create.mockResolvedValue(undefined as never);
    const older = deferred<BodyHistory>();
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(before));
    history.mockReturnValueOnce(older.promise).mockRejectedValue(new AppApiError('network'));
    await act(async () => void reader.result.current.refetch());
    const dropped = deferred<void>();
    const run = mockDb.run.bind(mockDb);
    jest.spyOn(mockDb, 'run').mockImplementation(async (sql, params) => {
      const result = await run(sql, params);
      if (sql.startsWith('DELETE')) await dropped.promise; // dropped, but the hook has not moved on yet
      return result;
    });
    const { result } = await renderHook(() => useCreateMeasurement(), { wrapper });

    let done!: Promise<unknown>;
    await act(async () => {
      done = result.current.register(REQUEST);
    });
    await act(async () => {
      older.resolve(before);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    await act(async () => {
      dropped.resolve();
      await done;
    });

    expect((await getResponse(mockDb, '7', 'body-composition:history'))?.body).not.toEqual(before);
  });
});

