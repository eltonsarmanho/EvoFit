import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { diaryKeys, useCalendarMonth, useExecutions } from '@/features/diary/queries';
import { AppApiError } from '@/services/api/errors';
import {
  getCalendarMonth,
  getExecutions,
  type CalendarMonth,
  type Execution,
} from '@/services/endpoints/diary';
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
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCalendarMonth: jest.fn(),
  getExecutions: jest.fn(),
}));

const getMonth = jest.mocked(getCalendarMonth);
const getExec = jest.mocked(getExecutions);
const T0 = new Date('2026-12-04T12:00:00.000Z').getTime();

const december: CalendarMonth = {
  days: [{ date: '2026-12-02', scheduled_training: 'Treino A' }],
  summary: { total_days_scheduled: 8, total_activities: 5 },
};
const november: CalendarMonth = { days: [{ date: '2026-11-03', scheduled_training: 'Treino B' }] };
const executions: Execution[] = [{ exercise_id: 5, actual_weight: '40-45kg', sets_completed: 3 }];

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
  getMonth.mockReset();
  getExec.mockReset();
  onlineManager.setOnline(true);
});
afterEach(() => {
  client.clear(); // drops gc and retry timers, so no worker keeps one alive
  jest.useRealTimers();
  mockDb.close();
});

describe('DIARY-35: successful reads are stored for the current user', () => {
  it('stores the month under calendar:YYYY-MM', async () => {
    getMonth.mockResolvedValue(december);
    const { result } = await renderHook(() => useCalendarMonth(2026, 12), { wrapper });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ data: december, source: 'network', fetchedAt: T0 });
    expect(getMonth).toHaveBeenCalledWith(2026, 12);
    expect(await getResponse(mockDb, '7', 'calendar:2026-12')).toEqual({ body: december, fetchedAt: T0 });
    expect(await mockDb.all('SELECT user_id FROM response_cache')).toEqual([{ user_id: '7' }]);
  });

  it('pads a single digit month in the stored key', async () => {
    getMonth.mockResolvedValue(november);
    await renderHook(() => useCalendarMonth(2026, 3), { wrapper });
    await waitFor(() => expect(getMonth).toHaveBeenCalled());
    await waitFor(async () => expect(await getResponse(mockDb, '7', 'calendar:2026-03')).not.toBeNull());
  });

  it('stores the executions under executions:<schedule_id>', async () => {
    getExec.mockResolvedValue(executions);
    const { result } = await renderHook(() => useExecutions(10), { wrapper });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ data: executions, source: 'network', fetchedAt: T0 });
    expect(getExec).toHaveBeenCalledWith(10);
    expect(await getResponse(mockDb, '7', 'executions:10')).toEqual({ body: executions, fetchedAt: T0 });
  });
});

describe('DIARY-36: network or 5xx serves the stored copy', () => {
  it.each([
    ['network', new AppApiError('network')],
    ['a 503', new AppApiError('http', { status: 503 })],
  ])('the month falls back on %s with source cache', async (_label, error) => {
    const storedAt = T0 - 60_000;
    await putResponse(mockDb, '7', 'calendar:2026-12', december, storedAt);
    getMonth.mockRejectedValue(error);

    const { result } = await renderHook(() => useCalendarMonth(2026, 12), { wrapper });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({ data: december, source: 'cache', fetchedAt: storedAt });
  });

  it('the executions fall back too, even with the device offline', async () => {
    onlineManager.setOnline(false);
    await putResponse(mockDb, '7', 'executions:10', executions, T0 - 1000);
    getExec.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useExecutions(10), { wrapper });

    await waitFor(() => expect(result.current.data).toMatchObject({ source: 'cache', data: executions }));
  });

  it('without a stored copy the error goes on', async () => {
    getMonth.mockRejectedValue(new AppApiError('network'));
    const { result } = await renderHook(() => useCalendarMonth(2026, 12), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect((result.current.error as AppApiError).kind).toBe('network');
  });
});

describe('DIARY-37: a 4xx never serves the stored copy', () => {
  it.each([400, 403, 404])('month %i is an error', async (status) => {
    await putResponse(mockDb, '7', 'calendar:2026-12', december, T0 - 1000);
    getMonth.mockRejectedValue(new AppApiError('http', { status }));

    const { result } = await renderHook(() => useCalendarMonth(2026, 12), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
    expect(getMonth).toHaveBeenCalledTimes(1);
  });

  it('executions 422 is an error', async () => {
    await putResponse(mockDb, '7', 'executions:10', executions, T0 - 1000);
    getExec.mockRejectedValue(new AppApiError('http', { status: 422 }));

    const { result } = await renderHook(() => useExecutions(10), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
  });
});

describe('DIARY-38: an invalid stored copy is ignored', () => {
  it('a month copy that fails validation is treated as no copy', async () => {
    await putResponse(mockDb, '7', 'calendar:2026-12', { days: 'x' }, T0 - 1000);
    getMonth.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useCalendarMonth(2026, 12), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
  });

  it('an executions copy without exercise_id is treated as no copy', async () => {
    await putResponse(mockDb, '7', 'executions:10', [{ actual_weight: '40kg' }], T0 - 1000);
    getExec.mockRejectedValue(new AppApiError('http', { status: 500 }));

    const { result } = await renderHook(() => useExecutions(10), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
  });
});

describe('DIARY-39 / AD-004: copies are per user', () => {
  it("another user's copy is never used", async () => {
    await putResponse(mockDb, '8', 'calendar:2026-12', december, T0 - 1000);
    getMonth.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useCalendarMonth(2026, 12), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 30_000 });
    expect(result.current.data).toBeUndefined();
  });
});

describe('DIARY-04: switching months', () => {
  it('a late answer of the previous month never replaces the current month', async () => {
    let resolveDecember: (value: CalendarMonth) => void = () => undefined;
    getMonth.mockImplementation((_year, month) =>
      month === 12
        ? new Promise<CalendarMonth>((resolve) => {
            resolveDecember = resolve;
          })
        : Promise.resolve(november),
    );

    const { result, rerender } = await renderHook(
      ({ month }: { month: number }) => useCalendarMonth(2026, month),
      { wrapper, initialProps: { month: 12 } },
    );
    await rerender({ month: 11 });
    await waitFor(() => expect(result.current.data?.data).toEqual(november));

    await act(async () => {
      resolveDecember(december);
    });

    expect(result.current.data?.data).toEqual(november);
    expect(client.getQueryData(diaryKeys.calendar(2026, 12))).toMatchObject({ data: december });
  });
});

describe('useExecutions without a schedule id', () => {
  it('does not query and does not store anything', async () => {
    const { result } = await renderHook(() => useExecutions(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(getExec).not.toHaveBeenCalled();
    expect(await mockDb.all('SELECT * FROM response_cache')).toEqual([]);
  });
});

describe('DIARY-26: query keys carry no secret', () => {
  it('keys hold only the month or the id', () => {
    expect(diaryKeys.calendar(2026, 12)).toEqual(['calendar', 2026, 12]);
    expect(diaryKeys.executions(10)).toEqual(['executions', 10]);
  });
});
