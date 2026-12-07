import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useDoneDates } from '@/features/diary/use-done-dates';
import { AppApiError } from '@/services/api/errors';
import { getCycleTrainings, type CycleTrainings } from '@/services/endpoints/diary';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ subscribe: () => () => undefined }),
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCycleTrainings: jest.fn(),
}));

const getCycles = jest.mocked(getCycleTrainings);

/** A record of `schedule_id` still waiting to be sent. */
const waiting = (scheduleId: number) =>
  enqueue(mockDb, '7', { schedule_id: scheduleId, exercise_id: 99, payload: '{}', now: 1 });

function cycles(dates?: { date: string; has_executions: boolean; completed?: boolean }[]): CycleTrainings {
  return [
    {
      cycle_id: 1,
      cycle_name: 'Ciclo 1',
      start_date: '2026-12-01',
      end_date: '2027-01-31',
      trainings: [
        {
          template_id: 1,
          name: 'Treino A',
          level: 1,
          frequency: null,
          exercise_count: 2,
          scheduled_count: 3,
          scheduled_dates: dates,
        },
      ],
    },
  ];
}

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function draft(workoutDate: string, concluded: number, exerciseId = 1) {
  return {
    schedule_id: 10,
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

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  getCycles.mockReset();
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

describe('DIARY-06: server and device dates', () => {
  it('unites the completed dates with those completed on the device', async () => {
    getCycles.mockResolvedValue(
      cycles([
        { date: '2026-12-02', has_executions: true, completed: true },
        { date: '2026-12-05', has_executions: false, completed: false },
        { date: '2026-12-06', has_executions: false, completed: false },
        { date: '2026-12-09', has_executions: false, completed: false },
      ]),
    );
    await upsertDraft(mockDb, '7', draft('2026-12-05', 1));
    await upsertDraft(mockDb, '7', draft('2026-12-05', 1, 2));
    await upsertDraft(mockDb, '7', draft('2026-12-06', 1, 3));
    await upsertDraft(mockDb, '7', draft('2026-12-06', 0, 4));
    await waiting(10);

    const { result } = await renderHook(() => useDoneDates(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());
    await waitFor(() => expect(result.current?.has('2026-12-05')).toBe(true));
    expect([...(result.current ?? [])].sort()).toEqual(['2026-12-02', '2026-12-05']);
  });

  it('a date concluded on the device shows without the server having confirmed it', async () => {
    getCycles.mockResolvedValue(cycles([{ date: '2026-12-09', has_executions: false, completed: false }]));
    await upsertDraft(mockDb, '7', draft('2026-12-09', 1));
    await upsertDraft(mockDb, '7', draft('2026-12-09', 1, 2));
    await waiting(10);

    const { result } = await renderHook(() => useDoneDates(), { wrapper });

    await waitFor(() => expect(result.current?.has('2026-12-09')).toBe(true));
  });

  it('DONE-02: once everything was sent, a date the server calls unfinished is not concluded', async () => {
    getCycles.mockResolvedValue(cycles([{ date: '2026-12-09', has_executions: true, completed: false }]));
    await upsertDraft(mockDb, '7', draft('2026-12-09', 1));
    await upsertDraft(mockDb, '7', draft('2026-12-09', 1, 2));

    const { result } = await renderHook(() => useDoneDates(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect([...(result.current ?? [])]).toEqual([]);
  });
});

describe('DIARY-13: no marks, no throw', () => {
  it('is null when scheduled_dates did not come', async () => {
    getCycles.mockResolvedValue(cycles(undefined));
    await upsertDraft(mockDb, '7', draft('2026-12-05', 1));

    const { result } = await renderHook(() => useDoneDates(), { wrapper });

    await waitFor(() => expect(getCycles).toHaveBeenCalled());
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(result.current).toBeNull();
  });

  it('is null when cycle-trainings fails, without throwing', async () => {
    getCycles.mockRejectedValue(new AppApiError('http', { status: 401 }));

    const { result } = await renderHook(() => useDoneDates(), { wrapper });

    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(result.current).toBeNull();
  });
});
