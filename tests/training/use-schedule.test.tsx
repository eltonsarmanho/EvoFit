import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { isOnline } from '@/features/training/connectivity';
import { useCycleTrainings } from '@/features/training/queries';
import { useScheduleTraining } from '@/features/training/use-schedule';
import { AppApiError } from '@/services/api/errors';
import {
  getCycleTrainings,
  scheduleTraining,
  type CycleTrainings,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';
import { getResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn() }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  scheduleTraining: jest.fn(),
  getCycleTrainings: jest.fn(),
}));

const schedule = jest.mocked(scheduleTraining);
const getCycles = jest.mocked(getCycleTrainings);
const online = jest.mocked(isOnline);

const request = { training_date: '2026-12-04', template_id: 5, cycle_id: 3 };

const cyclesBefore: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo 1',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [{ template_id: 5, name: 'Treino A', level: 1, frequency: '3x', exercise_count: 8, scheduled_count: 0 }],
  },
];
const cyclesAfter: CycleTrainings = [
  { ...cyclesBefore[0], trainings: [{ ...cyclesBefore[0].trainings[0], scheduled_count: 1 }] },
];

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
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(new Date('2026-12-04T12:00:00.000Z'));
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient();
  online.mockReturnValue(true);
  schedule.mockReset();
  getCycles.mockReset();
});
afterEach(() => {
  jest.useRealTimers();
  mockDb.close();
});

async function run(hook: { result: { current: ReturnType<typeof useScheduleTraining> } }) {
  let outcome: Awaited<ReturnType<ReturnType<typeof useScheduleTraining>['schedule']>> | undefined;
  await act(async () => {
    outcome = await hook.result.current.schedule(request);
  });
  return outcome;
}

describe('TRAIN-59: no connection', () => {
  it('answers "Agendar precisa de internet." without calling the API or queueing anything', async () => {
    online.mockReturnValue(false);
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    const outcome = await run(hook);

    expect(outcome).toEqual({ ok: false, reason: 'offline', message: 'Agendar precisa de internet.' });
    expect(schedule).not.toHaveBeenCalled();
    expect(await mockDb.all('SELECT * FROM outbox')).toEqual([]);
  });

  it('a request that fails for lack of network after all says the same', async () => {
    schedule.mockRejectedValue(new AppApiError('network'));
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({ ok: false, reason: 'offline', message: 'Agendar precisa de internet.' });
  });
});

describe('TRAIN-60, TRAIN-61: messages by status', () => {
  it('ONE-06: 409, the date is taken: the lists are read again and nothing is queued', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 409 }));
    getCycles.mockResolvedValue(cyclesBefore);
    const cycles = await renderHook(() => useCycleTrainings(), { wrapper });
    await waitFor(() => expect(cycles.result.current.data).toBeDefined());
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    const outcome = await run(hook);

    expect(outcome).toEqual({
      ok: false,
      reason: 'error',
      code: 'conflict',
      message: 'Já há um treino nesta data. Veja o dia no Diário.',
    });
    expect(getCycles).toHaveBeenCalledTimes(2);
    expect(await getResponse(mockDb, '7', 'cycle-trainings')).toMatchObject({ body: cyclesBefore });
    expect(await mockDb.all('SELECT * FROM outbox')).toEqual([]);
  });

  it('400: the training is not available on that date', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 400 }));
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({
      ok: false,
      reason: 'error',
      code: 'unavailable',
      message: 'Este treino não está disponível nesta data.',
    });
  });

  it('any other failure gets a generic message', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 500 }));
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    expect(await run(hook)).toEqual({
      ok: false,
      reason: 'error',
      code: 'generic',
      message: 'Não foi possível agendar o treino. Tente de novo.',
    });
  });
});

describe('TRAIN-58, TRAIN-62: success', () => {
  it('posts the chosen training, returns the date and refreshes the lists and their stored copies', async () => {
    getCycles.mockResolvedValueOnce(cyclesBefore);
    const cycles = await renderHook(() => useCycleTrainings(), { wrapper });
    await waitFor(() => expect(cycles.result.current.data).toBeDefined());
    schedule.mockResolvedValue({ schedule_id: 99, training_date: '2026-12-04' });
    getCycles.mockResolvedValue(cyclesAfter);
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    const outcome = await run(hook);

    expect(outcome).toEqual({ ok: true, date: '2026-12-04' });
    expect(schedule).toHaveBeenCalledWith(request);
    await waitFor(() => expect(cycles.result.current.data).toMatchObject({ data: cyclesAfter }));
    expect(await getResponse(mockDb, '7', 'cycle-trainings')).toMatchObject({ body: cyclesAfter });
  });
});

describe('SCHD-13: what is read again after a success', () => {
  it('the cycles, the day, its month and what the device concluded', async () => {
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    schedule.mockResolvedValue({ schedule_id: 99, training_date: '2026-12-04' });
    getCycles.mockResolvedValue(cyclesBefore);
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    await run(hook);

    const keys = invalidate.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
    expect(keys).toEqual(
      expect.arrayContaining([
        JSON.stringify(['cycle-trainings']),
        JSON.stringify(['exercises', '2026-12-04']),
        JSON.stringify(['calendar', 2026, 12]),
        JSON.stringify(['local-concluded']),
      ]),
    );
  });

  it('a refusal reads nothing of the day', async () => {
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    schedule.mockRejectedValue(new AppApiError('http', { status: 500 }));
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    await run(hook);

    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('TRAIN-63: double tap', () => {
  it('a second tap while the request is in flight sends nothing and the button state follows', async () => {
    const pending = deferred<{ schedule_id: number; training_date: string }>();
    schedule.mockReturnValue(pending.promise);
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });
    let first!: Promise<unknown>;
    let second!: Awaited<ReturnType<ReturnType<typeof useScheduleTraining>['schedule']>>;

    await act(async () => {
      first = hook.result.current.schedule(request);
      second = await hook.result.current.schedule(request);
    });

    expect(second).toEqual({ ok: false, reason: 'busy' });
    expect(schedule).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(hook.result.current.isPending).toBe(true));

    await act(async () => {
      pending.resolve({ schedule_id: 99, training_date: '2026-12-04' });
      await first;
    });

    await waitFor(() => expect(hook.result.current.isPending).toBe(false));
    schedule.mockResolvedValue({ schedule_id: 99, training_date: '2026-12-04' });
    expect(await run(hook)).toEqual({ ok: true, date: '2026-12-04' });
    expect(schedule).toHaveBeenCalledTimes(2);
  });

  it('after a failure a new tap is allowed', async () => {
    schedule.mockRejectedValueOnce(new AppApiError('http', { status: 409 }));
    schedule.mockResolvedValueOnce({ schedule_id: 99, training_date: '2026-12-04' });
    const hook = await renderHook(() => useScheduleTraining(), { wrapper });

    await run(hook);
    const outcome = await run(hook);

    expect(outcome).toEqual({ ok: true, date: '2026-12-04' });
  });
});
