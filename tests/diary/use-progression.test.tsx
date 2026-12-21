import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useProgression } from '@/features/diary/use-progression';
import { AppApiError } from '@/services/api/errors';
import {
  getDayExercises,
  getExecutions,
  type DayExercise,
  type DayExercises,
  type Execution,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';
import { putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getDayExercises: jest.fn(),
  getExecutions: jest.fn(),
}));

const getDay = jest.mocked(getDayExercises);
const getExec = jest.mocked(getExecutions);

function exercise(id: number, name: string, order: number): DayExercise {
  return {
    id,
    exercise_name: name,
    category: null,
    details: null,
    weight: '99kg',
    last_session_weight: null,
    last_session_date: null,
    planned_sets: 3,
    planned_reps: '10',
    urls: null,
    order,
  };
}

/** schedule ids follow the date: 2026-12-02 -> 1202. */
function scheduleOf(date: string): number {
  return Number(date.slice(5).replace('-', ''));
}

const SUPINO = exercise(1, 'Supino', 1);
const REMADA = exercise(2, 'Remada', 2);

function day(date: string, exercises = [SUPINO, REMADA]): DayExercises {
  return { schedule_id: scheduleOf(date), training_type: 'Treino A', date, exercises };
}

const loads: Record<string, Execution[]> = {
  '2026-12-02': [
    { exercise_id: 1, actual_weight: '40kg', sets_completed: 3 },
    { exercise_id: 2, actual_weight: '', sets_completed: 3 },
  ],
  '2026-12-09': [
    { exercise_id: 1, actual_weight: '42,5kg', sets_completed: 3 },
    { exercise_id: 2, actual_weight: '', sets_completed: 3 },
  ],
};

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(async () => {
  client = new QueryClient();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  getDay.mockReset();
  getExec.mockReset();
  getDay.mockImplementation(async (date) => day(date));
  getExec.mockImplementation(async (scheduleId) => {
    const date = Object.keys(loads).find((candidate) => scheduleOf(candidate) === scheduleId);
    return date ? loads[date] : [];
  });
});
afterEach(() => {
  client.clear(); // drops gc and retry timers, so no worker keeps one alive
  mockDb.close();
});

describe('DIARY-31: reads only the given dates', () => {
  it('two reads per date, in no other date', async () => {
    const { result } = await renderHook(() => useProgression(['2026-12-09', '2026-12-02']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(getDay.mock.calls.map(([date]) => date).sort()).toEqual(['2026-12-02', '2026-12-09']);
    expect(getExec.mock.calls.map(([id]) => id).sort()).toEqual([1202, 1209]);
  });

  it('never has more than 3 sessions in flight', async () => {
    const dates = Array.from({ length: 8 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    let inFlight = 0;
    let peak = 0;
    getDay.mockImplementation(async (date) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return day(date);
    });

    const { result } = await renderHook(() => useProgression(dates), { wrapper });

    await waitFor(() => expect(result.current.done).toBe(8));
    expect(getDay).toHaveBeenCalledTimes(8);
    expect(peak).toBe(3);
  });

  it('without dates makes no calls', async () => {
    const { result } = await renderHook(() => useProgression([]), { wrapper });

    expect(result.current).toMatchObject({ total: 0, done: 0, loading: false, exercises: [], failed: [] });
    expect(getDay).not.toHaveBeenCalled();
    expect(getExec).not.toHaveBeenCalled();
  });
});

describe('DIARY-31, PROG-01: exercises and their sessions', () => {
  it('lists the sessions oldest first with the load as registered', async () => {
    const { result } = await renderHook(() => useProgression(['2026-12-09', '2026-12-02']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.exercises).toEqual([
      {
        id: 1,
        name: 'Supino',
        entries: [
          { date: '2026-12-02', weight: '40kg' },
          { date: '2026-12-09', weight: '42,5kg' },
        ],
      },
      {
        id: 2,
        name: 'Remada',
        entries: [
          { date: '2026-12-02', weight: '' },
          { date: '2026-12-09', weight: '' },
        ],
      },
    ]);
    expect(result.current.source).toBe('network');
  });

  it('orders the exercises as in the most recent session', async () => {
    getDay.mockImplementation(async (date) =>
      date === '2026-12-09' ? day(date, [exercise(2, 'Remada', 1), exercise(1, 'Supino', 2)]) : day(date),
    );
    getExec.mockImplementation(async (scheduleId) =>
      scheduleId === 1209
        ? [
            { exercise_id: 1, actual_weight: '35kg', sets_completed: 3 },
            { exercise_id: 2, actual_weight: '20kg', sets_completed: 3 },
          ]
        : [
            { exercise_id: 1, actual_weight: '40kg', sets_completed: 3 },
            { exercise_id: 2, actual_weight: '20kg', sets_completed: 3 },
          ],
    );

    const { result } = await renderHook(() => useProgression(['2026-12-02', '2026-12-09']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.exercises.map((item) => item.name)).toEqual(['Remada', 'Supino']);
  });

  it('a load in an unknown format is kept as it came', async () => {
    getExec.mockImplementation(async (scheduleId) =>
      scheduleId === 1209
        ? [{ exercise_id: 1, actual_weight: '3x12', sets_completed: 3 }]
        : [{ exercise_id: 1, actual_weight: '40kg', sets_completed: 3 }],
    );

    const { result } = await renderHook(() => useProgression(['2026-12-02', '2026-12-09']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.exercises[0].entries).toEqual([
      { date: '2026-12-02', weight: '40kg' },
      { date: '2026-12-09', weight: '3x12' },
    ]);
  });

  it('an exercise without an execution in a session has no entry for it', async () => {
    getExec.mockImplementation(async (scheduleId) =>
      scheduleId === 1202 ? [{ exercise_id: 1, actual_weight: '40kg', sets_completed: 3 }] : loads['2026-12-09'],
    );

    const { result } = await renderHook(() => useProgression(['2026-12-02', '2026-12-09']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.exercises.find((item) => item.id === 2)?.entries).toHaveLength(1);
  });

  it('the suggested weight of exercises/{date} never appears as a load', async () => {
    getExec.mockResolvedValue([]);

    const { result } = await renderHook(() => useProgression(['2026-12-02']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.exercises).toEqual([]);
  });
});

describe('DIARY-34: progress', () => {
  it('reports done of total while loading', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    getDay.mockImplementation(async (date) => {
      await gate;
      return day(date);
    });

    const { result } = await renderHook(() => useProgression(['2026-12-02', '2026-12-09']), { wrapper });

    expect(result.current).toMatchObject({ loading: true, done: 0, total: 2 });
    await act(async () => release());
    await waitFor(() => expect(result.current).toMatchObject({ loading: false, done: 2, total: 2 }));
  });
});

describe('DIARY-33: failures and partial retry', () => {
  it('keeps the loaded sessions, lists the failed ones and retries only them', async () => {
    let fail = true;
    getDay.mockImplementation(async (date) => {
      if (date === '2026-12-09' && fail) throw new AppApiError('http', { status: 403 });
      return day(date);
    });

    const { result } = await renderHook(() => useProgression(['2026-12-02', '2026-12-09']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toEqual(['2026-12-09']);
    expect(result.current.exercises[0].entries).toEqual([{ date: '2026-12-02', weight: '40kg' }]);

    fail = false;
    getDay.mockClear();
    getExec.mockClear();
    await act(async () => result.current.retryFailed());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(getDay.mock.calls).toEqual([['2026-12-09']]);
    expect(getExec.mock.calls).toEqual([[1209]]);
    expect(result.current.failed).toEqual([]);
    expect(result.current.exercises[0].entries.map((entry) => entry.date)).toEqual(['2026-12-02', '2026-12-09']);
  });

  it('a failing executions read also fails the session', async () => {
    getExec.mockRejectedValue(new AppApiError('http', { status: 422 }));

    const { result } = await renderHook(() => useProgression(['2026-12-02']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toEqual(['2026-12-02']);
    expect(result.current.exercises).toEqual([]);
  });

  it('retryFailed with nothing failed does nothing', async () => {
    const { result } = await renderHook(() => useProgression(['2026-12-02']), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    getDay.mockClear();

    await act(async () => result.current.retryFailed());

    expect(getDay).not.toHaveBeenCalled();
  });
});

describe('DIARY-36: stored copies', () => {
  it('source is cache when any session came from the stored copy', async () => {
    await putResponse(mockDb, '7', 'exercises:2026-12-09', day('2026-12-09'), 1000);
    await putResponse(mockDb, '7', 'executions:1209', loads['2026-12-09'], 1000);
    getDay.mockImplementation(async (date) => {
      if (date === '2026-12-09') throw new AppApiError('network');
      return day(date);
    });
    getExec.mockImplementation(async (scheduleId) => {
      if (scheduleId === 1209) throw new AppApiError('network');
      return loads['2026-12-02'];
    });

    const { result } = await renderHook(() => useProgression(['2026-12-02', '2026-12-09']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toEqual([]);
    expect(result.current.source).toBe('cache');
    expect(result.current.fetchedAt).toBe(1000);
    expect(result.current.exercises[0].entries).toHaveLength(2);
  });

  it('stores each session read for the current user', async () => {
    const { result } = await renderHook(() => useProgression(['2026-12-02']), { wrapper });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(await mockDb.all('SELECT user_id, key FROM response_cache ORDER BY key')).toEqual([
      { user_id: '7', key: 'executions:1202' },
      { user_id: '7', key: 'exercises:2026-12-02' },
    ]);
  });
});

describe('partial-finish: a skipped date is not a session (SHOW-04)', () => {
  it('leaves it out of the first and the last record', async () => {
    getExec.mockImplementation(async (scheduleId) =>
      scheduleId === scheduleOf('2026-12-09')
        ? [{ exercise_id: 1, actual_weight: '', sets_completed: 0, status: 'skipped' }]
        : [{ exercise_id: 1, actual_weight: '40kg', sets_completed: 3, status: 'done' }],
    );

    const { result } = await renderHook(() => useProgression(['2026-12-02', '2026-12-09']), { wrapper });

    await waitFor(() => expect(result.current.done).toBe(2));
    expect(result.current.exercises).toEqual([{ id: 1, name: 'Supino', entries: [{ date: '2026-12-02', weight: '40kg' }] }]);
  });
});
