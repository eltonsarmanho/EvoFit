import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useLocalConcludedDates } from '@/features/training/use-local-concluded-dates';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;
let mockListeners: (() => void)[] = [];

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({
    subscribe: (listener: () => void) => {
      mockListeners.push(listener);
      return () => {
        mockListeners = mockListeners.filter((candidate) => candidate !== listener);
      };
    },
  }),
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));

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

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockListeners = [];
  client = new QueryClient();
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

describe('UNSCH-05: dates concluded on the device', () => {
  it('returns the dates of the current user concluded drafts, across schedules, and ignores the rest', async () => {
    await upsertDraft(mockDb, '7', draft(10, 1, '2026-12-07', 1));
    await upsertDraft(mockDb, '7', draft(11, 1, '2026-12-07', 1));
    await upsertDraft(mockDb, '7', draft(12, 1, '2026-12-08', 0));
    await upsertDraft(mockDb, '8', draft(13, 1, '2026-12-09', 1));

    const { result } = await renderHook(() => useLocalConcludedDates(), { wrapper });

    await waitFor(() => expect(result.current.has('2026-12-07')).toBe(true));
    expect([...result.current]).toEqual(['2026-12-07']);
  });

  it('starts empty and updates when the outbox notifies a change', async () => {
    const { result } = await renderHook(() => useLocalConcludedDates(), { wrapper });
    expect(result.current.size).toBe(0);
    await waitFor(() => expect(mockListeners).toHaveLength(1));

    await upsertDraft(mockDb, '7', draft(10, 1, '2026-12-07', 1));
    await act(async () => mockListeners.forEach((listener) => listener()));

    await waitFor(() => expect(result.current.has('2026-12-07')).toBe(true));
  });

  it('stops listening to the outbox on unmount', async () => {
    const { unmount } = await renderHook(() => useLocalConcludedDates(), { wrapper });
    await waitFor(() => expect(mockListeners).toHaveLength(1));
    await unmount();
    expect(mockListeners).toHaveLength(0);
  });

  it('a SQLite read failure gives an empty set and does not throw (the server still answers 409)', async () => {
    jest.spyOn(mockDb, 'all').mockRejectedValue(new Error('disk'));

    const { result } = await renderHook(() => useLocalConcludedDates(), { wrapper });

    await waitFor(() => expect(mockDb.all).toHaveBeenCalled());
    expect(result.current.size).toBe(0);
  });
});
