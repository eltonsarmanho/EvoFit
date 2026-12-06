import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { isOnline } from '@/features/training/connectivity';
import { useCycleTrainings } from '@/features/training/queries';
import { REMOVE_MESSAGES, useUnscheduleTraining } from '@/features/training/use-unschedule';
import { AppApiError } from '@/services/api/errors';
import { getCycleTrainings, unscheduleTraining, type CycleTrainings } from '@/services/endpoints/diary';
import { getDrafts, upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn() }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  unscheduleTraining: jest.fn(),
  getCycleTrainings: jest.fn(),
}));

const unschedule = jest.mocked(unscheduleTraining);
const getCycles = jest.mocked(getCycleTrainings);
const online = jest.mocked(isOnline);

const DATE = '2026-12-07';

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo 1',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [{ template_id: 5, name: 'Treino A', level: 1, frequency: '3x', exercise_count: 8, scheduled_count: 1 }],
  },
];

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function draft(scheduleId: number, exerciseId: number, workoutDate: string, concluded: number) {
  return {
    schedule_id: scheduleId,
    exercise_id: exerciseId,
    workout_date: workoutDate,
    loads: '["40"]',
    checked: '[true]',
    concluded_version: concluded,
    saved_version: 0,
    dirty: 0,
    updated_at: 1,
  };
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
  unschedule.mockReset();
  getCycles.mockReset();
  getCycles.mockResolvedValue(cycles);
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

type Hook = { result: { current: ReturnType<typeof useUnscheduleTraining> } };
async function run(hook: Hook, date = DATE) {
  let outcome: Awaited<ReturnType<ReturnType<typeof useUnscheduleTraining>['unschedule']>> | undefined;
  await act(async () => {
    outcome = await hook.result.current.unschedule(date);
  });
  return outcome;
}

describe('UNSCH-09: no connection', () => {
  it('answers "Remover precisa de internet." without calling the API', async () => {
    online.mockReturnValue(false);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({ ok: false, reason: 'offline', message: 'Remover precisa de internet.' });
    expect(unschedule).not.toHaveBeenCalled();
  });
});

describe('UNSCH-10: concluded on the device', () => {
  it('a concluded draft of that date, of any schedule, answers conflict without calling the API', async () => {
    await upsertDraft(mockDb, '7', draft(99, 1, DATE, 1));
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({
      ok: false,
      reason: 'conflict',
      message: 'Este treino já tem cargas registradas e não pode ser desagendado.',
    });
    expect(unschedule).not.toHaveBeenCalled();
  });

  it('a concluded draft of another date or another user does not block', async () => {
    await upsertDraft(mockDb, '7', draft(10, 1, '2026-12-08', 1));
    await upsertDraft(mockDb, '8', draft(11, 1, DATE, 1));
    unschedule.mockResolvedValue(undefined);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({ ok: true });
    expect(unschedule).toHaveBeenCalledWith(DATE);
  });

  it('a failed local read still lets the server decide', async () => {
    jest.spyOn(mockDb, 'all').mockRejectedValue(new Error('disk'));
    unschedule.mockResolvedValue(undefined);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({ ok: true });
    expect(unschedule).toHaveBeenCalledTimes(1);
  });

  it('server 409 answers conflict with the message and reloads cycle-trainings', async () => {
    unschedule.mockRejectedValue(new AppApiError('http', { status: 409 }));
    const cycleHook = await renderHook(() => useCycleTrainings(), { wrapper });
    await waitFor(() => expect(cycleHook.result.current.data).toBeDefined());
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({
      ok: false,
      reason: 'conflict',
      message: 'Este treino já tem cargas registradas e não pode ser desagendado.',
    });
    await waitFor(() => expect(getCycles).toHaveBeenCalledTimes(2));
  });
});

describe('UNSCH-11, UNSCH-12: other failures', () => {
  it('404 answers gone and reloads cycle-trainings', async () => {
    unschedule.mockRejectedValue(new AppApiError('http', { status: 404 }));
    const cycleHook = await renderHook(() => useCycleTrainings(), { wrapper });
    await waitFor(() => expect(cycleHook.result.current.data).toBeDefined());
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({ ok: false, reason: 'gone', message: 'Este dia já não tem treino agendado.' });
    await waitFor(() => expect(getCycles).toHaveBeenCalledTimes(2));
  });

  it.each([
    ['network', new AppApiError('network')],
    ['invalid response', new AppApiError('invalid_response')],
    ['500', new AppApiError('http', { status: 500 })],
  ])('%s answers the generic error and changes nothing locally', async (_name, error) => {
    await upsertDraft(mockDb, '7', draft(10, 1, DATE, 0));
    await putResponse(mockDb, '7', `exercises:${DATE}`, { a: 1 }, 1);
    unschedule.mockRejectedValue(error);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({
      ok: false,
      reason: 'error',
      message: 'Não foi possível remover o agendamento. Tente de novo.',
    });
    expect(await getDrafts(mockDb, '7', 10)).toHaveLength(1);
    expect(await getResponse(mockDb, '7', `exercises:${DATE}`)).not.toBeNull();
  });

  it('exports the spec texts', () => {
    expect(REMOVE_MESSAGES.success).toBe('Agendamento removido.');
  });
});

describe('UNSCH-07, UNSCH-08: success', () => {
  it('calls the API once, then clears unconcluded drafts and the stored workout of that date only', async () => {
    await upsertDraft(mockDb, '7', draft(10, 1, DATE, 0));
    await upsertDraft(mockDb, '7', draft(11, 1, '2026-12-08', 0));
    await upsertDraft(mockDb, '8', draft(12, 1, DATE, 0));
    await putResponse(mockDb, '7', `exercises:${DATE}`, { a: 1 }, 1);
    await putResponse(mockDb, '7', 'exercises:2026-12-08', { a: 2 }, 1);
    await putResponse(mockDb, '8', `exercises:${DATE}`, { a: 3 }, 1);
    unschedule.mockResolvedValue(undefined);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({ ok: true });

    expect(unschedule).toHaveBeenCalledTimes(1);
    expect(unschedule).toHaveBeenCalledWith(DATE);
    expect(await getDrafts(mockDb, '7', 10)).toEqual([]);
    expect(await getDrafts(mockDb, '7', 11)).toHaveLength(1);
    expect(await getDrafts(mockDb, '8', 12)).toHaveLength(1);
    expect(await getResponse(mockDb, '7', `exercises:${DATE}`)).toBeNull();
    expect(await getResponse(mockDb, '7', 'exercises:2026-12-08')).not.toBeNull();
    expect(await getResponse(mockDb, '8', `exercises:${DATE}`)).not.toBeNull();
  });

  it('touches the local data only after the server confirmed', async () => {
    await upsertDraft(mockDb, '7', draft(10, 1, DATE, 0));
    await putResponse(mockDb, '7', `exercises:${DATE}`, { a: 1 }, 1);
    const pending = deferred<void>();
    unschedule.mockReturnValue(pending.promise);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });
    let result!: Promise<unknown>;

    await act(async () => {
      result = hook.result.current.unschedule(DATE);
    });
    expect(await getDrafts(mockDb, '7', 10)).toHaveLength(1);
    expect(await getResponse(mockDb, '7', `exercises:${DATE}`)).not.toBeNull();

    await act(async () => {
      pending.resolve();
      await result;
    });
    expect(await getDrafts(mockDb, '7', 10)).toEqual([]);
  });

  it('removes the day query, and reloads cycle-trainings and the availability lists', async () => {
    client.setQueryData(['exercises', DATE], { status: 'ok' });
    client.setQueryData(['exercises', '2026-12-08'], { status: 'ok' });
    const cycleHook = await renderHook(() => useCycleTrainings(), { wrapper });
    await waitFor(() => expect(cycleHook.result.current.data).toBeDefined());
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    unschedule.mockResolvedValue(undefined);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    await run(hook);

    expect(client.getQueryData(['exercises', DATE])).toBeUndefined();
    expect(client.getQueryData(['exercises', '2026-12-08'])).toBeDefined();
    expect(invalidate).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['cycle-trainings'] }));
    expect(invalidate).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['available'] }));
    expect(invalidate).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['local-concluded'] }));
    await waitFor(() => expect(getCycles).toHaveBeenCalledTimes(2));
  });

  it('a failure clearing SQLite does not undo the success', async () => {
    unschedule.mockResolvedValue(undefined);
    jest.spyOn(mockDb, 'run').mockRejectedValue(new Error('disk'));
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({ ok: true });
  });
});

describe('DUNS-16: the month of the date', () => {
  it('reloads only that month, drops only its stored copy of this user and invalidates the stored drafts', async () => {
    await putResponse(mockDb, '7', 'calendar:2026-12', { days: [] }, 1);
    await putResponse(mockDb, '7', 'calendar:2026-11', { days: [] }, 1);
    await putResponse(mockDb, '8', 'calendar:2026-12', { days: [] }, 1);
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    unschedule.mockResolvedValue(undefined);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({ ok: true });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['calendar', 2026, 12], refetchType: 'all' });
    expect(invalidate).not.toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['calendar', 2026, 11] }));
    expect(invalidate).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['diary-drafts'] }));
    expect(await getResponse(mockDb, '7', 'calendar:2026-12')).toBeNull();
    expect(await getResponse(mockDb, '7', 'calendar:2026-11')).not.toBeNull();
    expect(await getResponse(mockDb, '8', 'calendar:2026-12')).not.toBeNull();
  });

  it('the stored month is dropped before the reload, so a reload never reads the old copy', async () => {
    await putResponse(mockDb, '7', 'calendar:2026-12', { days: [] }, 1);
    let copyAtReload: unknown = 'unset';
    jest.spyOn(client, 'invalidateQueries').mockImplementation(async (filters) => {
      if (JSON.stringify(filters?.queryKey) === JSON.stringify(['calendar', 2026, 12])) {
        copyAtReload = await getResponse(mockDb, '7', 'calendar:2026-12');
      }
    });
    unschedule.mockResolvedValue(undefined);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    await run(hook);

    expect(copyAtReload).toBeNull();
  });

  it('does not touch the month on a failure', async () => {
    await putResponse(mockDb, '7', 'calendar:2026-12', { days: [] }, 1);
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    unschedule.mockRejectedValue(new AppApiError('network'));
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });

    await run(hook);

    expect(invalidate).not.toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['calendar', 2026, 12] }));
    expect(await getResponse(mockDb, '7', 'calendar:2026-12')).not.toBeNull();
  });
});

describe('UNSCH-13: double tap', () => {
  it('a second tap during the call is busy, makes no call, and pendingDate follows', async () => {
    const pending = deferred<void>();
    unschedule.mockReturnValue(pending.promise);
    const hook = await renderHook(() => useUnscheduleTraining(), { wrapper });
    let first!: Promise<unknown>;
    let second!: Awaited<ReturnType<ReturnType<typeof useUnscheduleTraining>['unschedule']>>;

    await act(async () => {
      first = hook.result.current.unschedule(DATE);
      second = await hook.result.current.unschedule(DATE);
    });

    expect(second).toEqual({ ok: false, reason: 'busy' });
    expect(unschedule).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(hook.result.current.pendingDate).toBe(DATE));

    await act(async () => {
      pending.resolve();
      await first;
    });
    await waitFor(() => expect(hook.result.current.pendingDate).toBeNull());

    unschedule.mockResolvedValue(undefined);
    expect(await run(hook)).toEqual({ ok: true });
    expect(unschedule).toHaveBeenCalledTimes(2);
  });
});
