import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useHome } from '@/features/home/use-home';
import { LOCAL_CONCLUDED_KEY } from '@/features/training/use-local-concluded-dates';
import { AppApiError } from '@/services/api/errors';
import {
  getCalendarMonth,
  getCycleTrainings,
  getDayExercises,
  getExecutions,
  type CalendarMonth,
  type CycleTrainings,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';
import { putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;
let mockFocused = true;

jest.mock('expo-router', () => ({
  // Runs the callback while the screen is focused, as the navigator does.
  useFocusEffect: (callback: () => void) =>
    jest.requireActual<typeof import('react')>('react').useEffect(() => {
      if (mockFocused) callback();
    }, [callback, mockFocused]),
}));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ subscribe: () => () => undefined }),
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCalendarMonth: jest.fn(),
  getCycleTrainings: jest.fn(),
  getDayExercises: jest.fn(),
  getExecutions: jest.fn(),
}));

const getMonth = jest.mocked(getCalendarMonth);
const getCycles = jest.mocked(getCycleTrainings);

// Wednesday 2026-12-09: the week is Sunday 6 to Saturday 12, all in December.
const WEDNESDAY = new Date(2026, 11, 9, 12, 0, 0);
// Wednesday 2026-12-02: the week is Sunday 11/29 to Saturday 12/05, across two months.
const CROSSING = new Date(2026, 11, 2, 12, 0, 0);

const december: CalendarMonth = {
  days: [
    { date: '2026-12-07', scheduled_training: 'Treino A' },
    { date: '2026-12-09', scheduled_training: 'Treino B' },
    { date: '2026-12-11', scheduled_training: 'Treino A' },
    { date: '2026-12-12' }, // activity only: not a scheduled training
    { date: '2026-11-30', scheduled_training: 'Fora do mês' }, // outside the month asked for: ignored
  ],
};
const decemberCrossing: CalendarMonth = { days: [{ date: '2026-12-02', scheduled_training: 'Treino B' }, { date: '2026-12-04', scheduled_training: 'Treino A' }] };
const november: CalendarMonth = { days: [{ date: '2026-11-30', scheduled_training: 'Treino A' }] };

function cycles(scheduledDates?: { date: string; has_executions: boolean; completed?: boolean }[]): CycleTrainings {
  return [
    {
      cycle_id: 1,
      cycle_name: 'Ciclo 1',
      start_date: '2026-11-01',
      end_date: '2027-01-31',
      trainings: [{ template_id: 1, name: 'Treino A', level: 1, frequency: null, exercise_count: 5, scheduled_count: 3, scheduled_dates: scheduledDates }],
    },
  ];
}

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Lets the reads that already ended notify the hook, so no update lands after the test. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

function at(now: Date) {
  jest.setSystemTime(now);
}

beforeEach(async () => {
  // Only the clock is faked: the waits below run on real timers while the reads settle.
  jest.useFakeTimers({
    now: WEDNESDAY,
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime'],
  });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockFocused = true;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  getMonth.mockReset();
  getCycles.mockReset();
  getMonth.mockResolvedValue(december);
  getCycles.mockResolvedValue(cycles([{ date: '2026-12-07', has_executions: true, completed: true }, { date: '2026-12-11', has_executions: false, completed: false }]));
});
afterEach(async () => {
  await settle();
  client.clear();
  jest.useRealTimers();
  mockDb.close();
});

const idle = () => waitFor(() => expect(client.isFetching()).toBe(0));
describe('HOME-05, HOME-10: loading, error and data per block', () => {
  it('loading before any read arrives: both blocks loading, nothing asserted about the day', async () => {
    getMonth.mockReturnValue(new Promise(() => undefined));
    getCycles.mockReturnValue(new Promise(() => undefined));

    const { result } = await renderHook(() => useHome(), { wrapper });
    await waitFor(() => expect(client.getQueryState(LOCAL_CONCLUDED_KEY)?.status).toBe('success'));

    expect(result.current.status).toEqual({ today: 'loading', week: 'loading' });
    expect(result.current.todayCard).toEqual({ kind: 'unknown' });
    expect(result.current.week).toBeNull();
  });

  it('HOME-05: with the month ready and the cycles pending, both blocks stay loading and assert nothing', async () => {
    getCycles.mockReturnValue(new Promise(() => undefined));

    const { result } = await renderHook(() => useHome(), { wrapper });
    await waitFor(() => expect(client.getQueryState(['calendar', 2026, 12])?.status).toBe('success'));
    await settle();

    expect(result.current.status).toEqual({ today: 'loading', week: 'loading' });
    expect(result.current.todayCard).toEqual({ kind: 'unknown' });
    expect(result.current.week).toBeNull();
  });

  it('HOME-06: with the cycles failed, today stays scheduled with no conclusion claimed', async () => {
    getCycles.mockRejectedValue(new AppApiError('http', { status: 404 }));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status).toEqual({ today: 'ready', week: 'ready' }));
    expect(result.current.todayCard).toEqual({ kind: 'scheduled', name: 'Treino B', resume: false });
    expect(result.current.week?.doneCount).toBeNull();
  });

  it('data from the network: today scheduled, week with 1 of 3 and no stored-copy age', async () => {
    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status).toEqual({ today: 'ready', week: 'ready' }));
    await waitFor(() => expect(result.current.recent).not.toBeNull());
    expect(result.current.today).toBe('2026-12-09');
    expect(result.current.todayCard).toEqual({ kind: 'scheduled', name: 'Treino B', resume: false });
    expect(result.current.week?.scheduledCount).toBe(3);
    expect(result.current.week?.doneCount).toBe(1);
    expect(result.current.week?.days.map((day) => day.state)).toEqual(['free', 'done', 'free', 'today', 'free', 'scheduled', 'free']);
    expect(result.current.next).toEqual({ date: '2026-12-11', name: 'Treino A' });
    expect(result.current.recent).toEqual([{ date: '2026-12-07', name: 'Treino A' }]);
    expect(result.current.stale).toBeNull();
  });

  it('a failure with no stored copy: both blocks in error, the card still says nothing about the day', async () => {
    getMonth.mockRejectedValue(new AppApiError('http', { status: 404 }));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status).toEqual({ today: 'error', week: 'error' }));
    expect(result.current.todayCard).toEqual({ kind: 'unknown' });
    expect(result.current.week).toBeNull();
  });

  it('a week inside one month asks for that month only', async () => {
    await renderHook(() => useHome(), { wrapper });
    await idle();

    expect(getMonth.mock.calls).toEqual([[2026, 12]]);
  });

  it('a week across two months asks for both and sums them', async () => {
    at(CROSSING);
    getMonth.mockImplementation((year, month) => Promise.resolve(month === 11 ? november : decemberCrossing));
    getCycles.mockResolvedValue(cycles([{ date: '2026-11-30', has_executions: true, completed: true }]));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status.week).toBe('ready'));
    expect(getMonth).toHaveBeenCalledWith(2026, 11);
    expect(getMonth).toHaveBeenCalledWith(2026, 12);
    expect(result.current.todayCard).toEqual({ kind: 'scheduled', name: 'Treino B', resume: false });
    expect(result.current.week?.days.map((day) => day.state)).toEqual(['free', 'done', 'free', 'today', 'free', 'scheduled', 'free']);
    expect(result.current.week?.scheduledCount).toBe(3);
  });

  it('across two months, the one that did not arrive keeps the week loading while today is already ready', async () => {
    at(CROSSING);
    getMonth.mockImplementation((year, month) => (month === 11 ? new Promise(() => undefined) : Promise.resolve(decemberCrossing)));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status.today).toBe('ready'));
    expect(result.current.status.week).toBe('loading');
    expect(result.current.week).toBeNull();
  });

  it('across two months, one that failed with no copy makes the week an error while today is ready', async () => {
    at(CROSSING);
    getMonth.mockImplementation((year, month) =>
      month === 11 ? Promise.reject(new AppApiError('http', { status: 404 })) : Promise.resolve(decemberCrossing),
    );

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status).toEqual({ today: 'ready', week: 'error' }));
  });

  it('a day dated outside the month that was asked for is ignored (edge case)', async () => {
    at(CROSSING);
    getMonth.mockImplementation((year, month) => Promise.resolve(month === 11 ? { days: [{ date: '2026-12-02', scheduled_training: 'Fora do mês' }] } : { days: [] }));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status.week).toBe('ready'));
    expect(result.current.todayCard).toEqual({ kind: 'rest' });
    expect(result.current.week?.scheduledCount).toBe(0);
  });
});

describe('HOME-06, HOME-13: conclusion unknown or cycles failed', () => {
  it('cycle-trainings without scheduled_dates: today scheduled, no conclusion in the week, recent hidden', async () => {
    getCycles.mockResolvedValue(cycles(undefined));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status.week).toBe('ready'));
    await idle();
    expect(result.current.todayCard).toEqual({ kind: 'scheduled', name: 'Treino B', resume: false });
    expect(result.current.week?.doneCount).toBeNull();
    expect(result.current.recent).toBeNull();
    expect(result.current.next).toBeNull();
  });

  it('cycle-trainings failing: the calendar still gives today as scheduled; next and recent are omitted', async () => {
    getCycles.mockRejectedValue(new AppApiError('http', { status: 403 }));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.status.week).toBe('ready'));
    await idle();
    expect(result.current.todayCard).toEqual({ kind: 'scheduled', name: 'Treino B', resume: false });
    expect(result.current.week?.doneCount).toBeNull();
    expect(result.current.next).toBeNull();
    expect(result.current.recent).toBeNull();
  });

  it('today concluded by the server is concluded', async () => {
    getCycles.mockResolvedValue(cycles([{ date: '2026-12-09', has_executions: true, completed: true }]));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.todayCard).toEqual({ kind: 'concluded', name: 'Treino B' }));
  });
});

describe('HOME-14: stored copies are labelled', () => {
  it('reads from the stored copy when the network is down and reports the oldest age', async () => {
    await putResponse(mockDb, '7', 'calendar:2026-12', december, 5_000);
    await putResponse(mockDb, '7', 'cycle-trainings', cycles([{ date: '2026-12-07', has_executions: true, completed: true }]), 9_000);
    getMonth.mockRejectedValue(new AppApiError('network'));
    getCycles.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.stale).toBe(5_000));
    expect(result.current.status).toEqual({ today: 'ready', week: 'ready' });
    expect(result.current.todayCard).toEqual({ kind: 'scheduled', name: 'Treino B', resume: false });
  });

  it('with only the cycles from the copy the age is the cycles copy', async () => {
    await putResponse(mockDb, '7', 'cycle-trainings', cycles([{ date: '2026-12-07', has_executions: true, completed: true }]), 9_000);
    getCycles.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.stale).toBe(9_000));
  });
});

describe('HOME-15: refresh', () => {
  it('reloads the month of the week and the cycles, then settles', async () => {
    const { result } = await renderHook(() => useHome(), { wrapper });
    await idle();
    getMonth.mockClear();
    getCycles.mockClear();

    await act(async () => {
      await result.current.refresh();
    });

    expect(getMonth.mock.calls).toEqual([[2026, 12]]);
    expect(getCycles).toHaveBeenCalledTimes(1);
  });

  it('across two months it reloads both', async () => {
    at(CROSSING);
    getMonth.mockImplementation((year, month) => Promise.resolve(month === 11 ? november : decemberCrossing));
    const { result } = await renderHook(() => useHome(), { wrapper });
    await idle();
    getMonth.mockClear();

    await act(async () => {
      await result.current.refresh();
    });

    expect(getMonth.mock.calls.map(([, month]) => month).sort()).toEqual([11, 12]);
  });

  it('settles even when every read fails, without throwing', async () => {
    const { result } = await renderHook(() => useHome(), { wrapper });
    await idle();
    getMonth.mockRejectedValue(new AppApiError('http', { status: 403 }));
    getCycles.mockRejectedValue(new AppApiError('http', { status: 403 }));

    await act(async () => {
      await expect(result.current.refresh()).resolves.toBeUndefined();
    });
  });

  it('retry reloads the same reads', async () => {
    const { result } = await renderHook(() => useHome(), { wrapper });
    await idle();
    getMonth.mockClear();
    getCycles.mockClear();

    await act(async () => {
      result.current.retry();
    });

    await waitFor(() => expect(getMonth).toHaveBeenCalledTimes(1));
    expect(getCycles).toHaveBeenCalledTimes(1);
  });
});

describe('HOME-16: focus', () => {
  it('the first focus is the mount and reloads nothing; coming back reloads cycle-trainings and the month of today only', async () => {
    at(CROSSING);
    getMonth.mockImplementation((year, month) => Promise.resolve(month === 11 ? november : decemberCrossing));
    const { rerender } = await renderHook(() => useHome(), { wrapper });
    await idle();
    expect(getMonth).toHaveBeenCalledTimes(2);
    expect(getCycles).toHaveBeenCalledTimes(1);
    getMonth.mockClear();
    getCycles.mockClear();

    mockFocused = false;
    await rerender({});
    await idle();
    expect(getMonth).not.toHaveBeenCalled();

    mockFocused = true;
    await rerender({});
    await waitFor(() => expect(getCycles).toHaveBeenCalledTimes(1));
    await idle();
    expect(getMonth.mock.calls).toEqual([[2026, 12]]);
  });
});

describe('HOME-16: the mount with data already cached', () => {
  it('reloads nothing: the first focus is not a return to the tab', async () => {
    at(CROSSING);
    client.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } });
    const read = <T,>(data: T) => ({ data, source: 'network' as const, fetchedAt: Date.now() });
    client.setQueryData(['calendar', 2026, 11], read(november));
    client.setQueryData(['calendar', 2026, 12], read(decemberCrossing));
    client.setQueryData(['cycle-trainings'], read(cycles(undefined)));

    await renderHook(() => useHome(), { wrapper });
    await idle();

    expect(getMonth).not.toHaveBeenCalled();
    expect(getCycles).not.toHaveBeenCalled();
  });
});

describe('HOME-18: nothing about the workouts in logs or query keys', () => {
  it('writes nothing to the console, and the keys carry only dates', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation(() => undefined),
    );

    const { result } = await renderHook(() => useHome(), { wrapper });
    // Wait for the data itself: asserting before it arrives would prove nothing.
    await waitFor(() => expect(result.current.next).not.toBeNull());
    await idle();

    expect(logs.flatMap((log) => log.mock.calls)).toEqual([]);
    for (const { queryKey } of client.getQueryCache().getAll()) {
      expect(JSON.stringify(queryKey)).not.toMatch(/Treino|kg|token/i);
    }
    logs.forEach((log) => log.mockRestore());
  });
});

describe('HOME-19: no workout reads', () => {
  it('never asks for the exercises of a day or for executions', async () => {
    const { result } = await renderHook(() => useHome(), { wrapper });
    await idle();
    await act(async () => {
      await result.current.refresh();
    });

    expect(getDayExercises).not.toHaveBeenCalled();
    expect(getExecutions).not.toHaveBeenCalled();
  });
});

describe('DIARY-40: an unfinished workout of today', () => {
  it('asks to continue it, without calling it concluded', async () => {
    getMonth.mockResolvedValue({ days: [{ date: '2026-12-09', scheduled_training: 'Treino B' }] });
    getCycles.mockResolvedValue(cycles([{ date: '2026-12-09', has_executions: true, completed: false }]));

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.todayCard).toEqual({ kind: 'scheduled', name: 'Treino B', resume: true }));
  });
});

describe('DIARY-40: what the Início may say about a workout of today', () => {
  const today = async (entry: { has_executions: boolean; completed?: boolean }) => {
    getMonth.mockResolvedValue({ days: [{ date: '2026-12-09', scheduled_training: 'Treino B' }] });
    getCycles.mockResolvedValue(cycles([{ date: '2026-12-09', ...entry }]));
    const { result } = await renderHook(() => useHome(), { wrapper });
    await waitFor(() => expect(result.current.status.today).toBe('ready'));
    await idle();
    return result;
  };

  it('does not offer to continue when the server copy does not say it is unfinished', async () => {
    const result = await today({ has_executions: true });

    expect(result.current.todayCard).toEqual({ kind: 'scheduled', name: 'Treino B', resume: false });
  });

  it('a started workout is not listed among the recent concluded ones', async () => {
    const result = await today({ has_executions: true, completed: false });

    expect(result.current.recent).toEqual([]);
  });
});

describe('DONE-06: a recorded conclusion without an active cycle', () => {
  it('shows the workout of today as concluded', async () => {
    getMonth.mockResolvedValue({ days: [{ date: '2026-12-09', scheduled_training: 'Treino B', completed: true }] });
    getCycles.mockResolvedValue([]);

    const { result } = await renderHook(() => useHome(), { wrapper });

    await waitFor(() => expect(result.current.todayCard).toEqual({ kind: 'concluded', name: 'Treino B' }));
    expect(result.current.week?.days[3].state).toBe('done');
  });
});
