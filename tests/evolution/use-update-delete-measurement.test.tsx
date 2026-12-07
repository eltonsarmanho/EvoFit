import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useBodyHistory } from '@/features/evolution/queries';
import { useDeleteMeasurement } from '@/features/evolution/use-delete-measurement';
import { useUpdateMeasurement } from '@/features/evolution/use-update-measurement';
import { isOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import {
  deleteMeasurement,
  getBodyHistory,
  updateMeasurement,
  type BodyHistory,
} from '@/services/endpoints/body-composition';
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
  updateMeasurement: jest.fn(),
  deleteMeasurement: jest.fn(),
  getBodyHistory: jest.fn(),
}));

const update = jest.mocked(updateMeasurement);
const remove = jest.mocked(deleteMeasurement);
const history = jest.mocked(getBodyHistory);
const online = jest.mocked(isOnline);

const PATCH = { weight: 71.123, waist_circumference: 83.456, bmi: null };
const before: BodyHistory = {
  total: 1,
  measurements: [{ id: 5, measurement_date: '2026-11-01', weight: 70, body_fat_percentage: null, muscle_mass: null, waist_circumference: null }],
  weight_trend: null,
  latest_weight: 70,
  weight_change: null,
};
const after: BodyHistory = { total: 0, measurements: [], weight_trend: null, latest_weight: null, weight_change: null };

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
  for (const mock of [update, remove, history]) mock.mockReset();
  history.mockResolvedValue(before);
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

/** Both actions behind one shape: the same rules hold for edit and delete. */
const ACTIONS = [
  {
    name: 'update',
    mock: update,
    success: 'Medição atualizada.',
    failure: 'Não foi possível salvar as alterações. Tente de novo.',
    expectedArgs: [5, PATCH],
    use: () => {
      const hook = useUpdateMeasurement();
      return { act: () => hook.update(5, PATCH), pending: hook.pending };
    },
  },
  {
    name: 'delete',
    mock: remove,
    success: 'Medição excluída.',
    failure: 'Não foi possível excluir a medição. Tente de novo.',
    expectedArgs: [5],
    use: () => {
      const hook = useDeleteMeasurement();
      return { act: () => hook.remove(5), pending: hook.pending };
    },
  },
] as const;

describe.each(ACTIONS)('$name a measurement (ECL-10, ECL-12..15)', ({ mock, success, failure, expectedArgs, use }) => {
  it('one call; the message only after the 2xx, then the copy dropped and the history reloaded', async () => {
    const gate = deferred<void>();
    (mock as jest.Mock).mockReturnValue(gate.promise);
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(before));
    expect(await getResponse(mockDb, '7', 'body-composition:history')).not.toBeNull();
    const { result } = await renderHook(use, { wrapper });
    history.mockResolvedValue(after);

    let outcome: unknown;
    let call!: Promise<unknown>;
    await act(async () => {
      call = result.current.act().then((value) => {
        outcome = value;
      });
    });
    expect(outcome).toBeUndefined();
    expect(result.current.pending).toBe(true);
    expect(history).toHaveBeenCalledTimes(1);
    gate.resolve();
    await act(async () => {
      await call;
    });

    expect(outcome).toEqual({ ok: true, message: success });
    expect(result.current.pending).toBe(false);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock).toHaveBeenCalledWith(...expectedArgs);
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(after));
  });

  it('reports success while the reload is still running, with the stored copy already gone', async () => {
    (mock as jest.Mock).mockResolvedValue(undefined);
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(before));
    const { result } = await renderHook(use, { wrapper });
    const reload = deferred<BodyHistory>();
    history.mockReturnValue(reload.promise);

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.act();
    });

    expect(outcome).toEqual({ ok: true, message: success });
    expect(history).toHaveBeenCalledTimes(2);
    expect(await getResponse(mockDb, '7', 'body-composition:history')).toBeNull();
    await act(async () => {
      reload.resolve(after);
    });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(after));
  });

  it('a reload that fails still shows the confirmed change, with no summary made up for it', async () => {
    (mock as jest.Mock).mockResolvedValue(undefined);
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(before));
    const { result } = await renderHook(use, { wrapper });
    history.mockRejectedValue(new AppApiError('http', { status: 422 }));

    await act(async () => {
      await result.current.act();
    });

    await waitFor(() => expect(reader.result.current.isError).toBe(true));
    const shown = reader.result.current.data!.data;
    expect(shown.measurements).toEqual(mock === remove ? [] : [{ ...before.measurements[0], ...PATCH }]);
    expect(shown.total).toBe(mock === remove ? 0 : 1);
    expect([shown.latest_weight, shown.weight_change, shown.weight_trend]).toEqual([null, null, null]);
  });

  /** An older read in flight, then the reload that follows the action, both answered by hand. */
  async function actWithReadInFlight(use: () => { act: () => Promise<unknown> }) {
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(before));
    const { result } = await renderHook(use, { wrapper });
    const older = deferred<BodyHistory>();
    let failReload!: () => void;
    const reload = new Promise<BodyHistory>((_, reject) => {
      failReload = () => reject(new AppApiError('network'));
    });
    history.mockReturnValueOnce(older.promise).mockReturnValue(reload);
    await act(async () => {
      void reader.result.current.refetch();
    });
    return { reader, result, older, failReload: () => (client.setDefaultOptions({ queries: { retry: false } }), failReload()) };
  }

  it('an older read that answers after the change reaches neither the screen nor the stored copy', async () => {
    (mock as jest.Mock).mockResolvedValue(undefined);
    const { reader, result, older, failReload } = await actWithReadInFlight(use);

    await act(async () => {
      await result.current.act();
    });
    await act(async () => {
      older.resolve(before);
    });
    await act(async () => {
      failReload();
    });

    expect(client.getQueryData<{ data: BodyHistory }>(["body-composition", "history"])!.data.measurements).not.toEqual(before.measurements);
    expect(await getResponse(mockDb, '7', 'body-composition:history')).toBeNull();
  });

  it('an older read that answers while the stored copy is being dropped does not undo the change', async () => {
    (mock as jest.Mock).mockResolvedValue(undefined);
    const { reader, result, older, failReload } = await actWithReadInFlight(use);
    const dropped = deferred<void>();
    const run = mockDb.run.bind(mockDb);
    jest.spyOn(mockDb, 'run').mockImplementation(async (sql, params) => {
      if (sql.startsWith('DELETE')) await dropped.promise;
      return run(sql, params);
    });

    let done!: Promise<unknown>;
    await act(async () => {
      done = result.current.act();
    });
    await act(async () => {
      older.resolve(before);
    });
    await act(async () => {
      dropped.resolve();
      await done;
    });
    await act(async () => {
      failReload();
    });

    expect(client.getQueryData<{ data: BodyHistory }>(["body-composition", "history"])!.data.measurements).not.toEqual(before.measurements);
    expect(await getResponse(mockDb, '7', 'body-composition:history')).toBeNull();
  });

  it('on a 404, an older read that answers right after the stored copy was dropped is not stored again', async () => {
    (mock as jest.Mock).mockRejectedValue(new AppApiError('http', { status: 404 }));
    const { result, older, failReload } = await actWithReadInFlight(use);
    const dropped = deferred<void>();
    const run = mockDb.run.bind(mockDb);
    jest.spyOn(mockDb, 'run').mockImplementation(async (sql, params) => {
      const answer = await run(sql, params);
      if (sql.startsWith('DELETE')) await dropped.promise; // dropped, but the hook has not moved on yet
      return answer;
    });

    let done!: Promise<unknown>;
    await act(async () => {
      done = result.current.act();
    });
    await act(async () => {
      older.resolve(before);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    await act(async () => {
      dropped.resolve();
      await done;
    });
    await act(async () => {
      failReload();
    });

    expect(await getResponse(mockDb, '7', 'body-composition:history')).toBeNull();
  });

  it('after a 404 too, an older read does not put the gone measurement back in the stored copy', async () => {
    (mock as jest.Mock).mockRejectedValue(new AppApiError('http', { status: 404 }));
    const { result, older, failReload } = await actWithReadInFlight(use);

    await act(async () => {
      await result.current.act();
    });
    await act(async () => {
      older.resolve(before);
    });
    await act(async () => {
      failReload();
    });

    expect(await getResponse(mockDb, '7', 'body-composition:history')).toBeNull();
  });

  it('404: the measurement is gone, said in words, and the history reloaded (ECL-14)', async () => {
    (mock as jest.Mock).mockRejectedValue(new AppApiError('http', { status: 404 }));
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(before));
    const { result } = await renderHook(use, { wrapper });
    history.mockResolvedValue(after);

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.act();
    });

    expect(outcome).toEqual({ ok: false, reason: 'missing', message: 'Esta medição não existe mais. Atualize a lista.' });
    await waitFor(() => expect(reader.result.current.data?.data).toEqual(after));
  });

  it.each([
    ['422', new AppApiError('http', { status: 422 }), 'invalid', 'Confira os valores informados.'],
    ['a network failure', new AppApiError('network'), 'error', null],
    ['a 500', new AppApiError('http', { status: 500 }), 'error', null],
  ])('%s: the exact message, no success, history and copy untouched (ECL-13, ECL-14)', async (_name, error, reason, message) => {
    (mock as jest.Mock).mockRejectedValue(error);
    await putResponse(mockDb, '7', 'body-composition:history', before, 1);
    const { result } = await renderHook(use, { wrapper });

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.act();
    });

    expect(outcome).toEqual({ ok: false, reason, message: message ?? failure });
    expect(result.current.pending).toBe(false);
    expect(history).not.toHaveBeenCalled();
    expect(await getResponse(mockDb, '7', 'body-composition:history')).toMatchObject({ body: before });
  });

  it('a second tap during the call is ignored (ECL-12)', async () => {
    const gate = deferred<void>();
    (mock as jest.Mock).mockReturnValue(gate.promise);
    const { result } = await renderHook(use, { wrapper });

    const outcomes: unknown[] = [];
    await act(async () => {
      void result.current.act().then((value) => outcomes.push(value));
      void result.current.act().then((value) => outcomes.push(value));
    });
    expect(outcomes).toEqual([{ ok: false, reason: 'busy' }]);
    await act(async () => {
      gate.resolve();
    });
    await waitFor(() => expect(outcomes).toHaveLength(2));
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it('offline: no call at all and the message of the spec (ECL-13)', async () => {
    online.mockReturnValue(false);
    const { result } = await renderHook(use, { wrapper });

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.act();
    });

    expect(outcome).toEqual({ ok: false, reason: 'offline', message: 'Editar e excluir precisam de internet.' });
    expect(mock).not.toHaveBeenCalled();
  });

  it('nothing of the values reaches a query key, the mutation cache, a log or the local database (ECL-15)', async () => {
    (mock as jest.Mock).mockResolvedValue(undefined);
    const spies = (['log', 'warn', 'error', 'info'] as const).map((method) => jest.spyOn(console, method).mockImplementation());
    const reader = await renderHook(() => useBodyHistory(), { wrapper });
    await waitFor(() => expect(reader.result.current.data).toBeDefined());
    const { result } = await renderHook(use, { wrapper });
    await act(async () => {
      await result.current.act();
    });

    const keys = JSON.stringify(client.getQueryCache().getAll().map((query) => query.queryKey));
    expect(keys).not.toMatch(/71\.123|83\.456/);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(JSON.stringify(await mockDb.all('SELECT * FROM response_cache'))).not.toMatch(/71\.123|83\.456/);
    expect(JSON.stringify(spies.flatMap((spy) => spy.mock.calls))).not.toMatch(/71\.123|83\.456/);
    spies.forEach((spy) => spy.mockRestore());
  });
});
