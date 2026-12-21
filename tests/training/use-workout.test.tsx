import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { closeWorkout, draftStore, setLoad } from '@/features/training/draft-store';
import { useWorkout } from '@/features/training/use-workout';
import { AppApiError } from '@/services/api/errors';
import { getDayExercises, type DayExercise, type DayExercises } from '@/services/endpoints/diary';
import { markDraftSaved, upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';
import { putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;
let mockUserId = 7;
const mockKick = jest.fn();
let mockListeners: (() => void)[] = [];

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({
    kick: mockKick,
    subscribe: (listener: () => void) => {
      mockListeners.push(listener);
      return () => {
        mockListeners = mockListeners.filter((candidate) => candidate !== listener);
      };
    },
  }),
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: mockUserId } } }) },
  useSession: (selector: (state: unknown) => unknown) => selector({ session: { user: { id: mockUserId } } }),
}));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(() => Promise.resolve()), ImpactFeedbackStyle: { Light: 'light' } }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getDayExercises: jest.fn(),
}));

const getDay = jest.mocked(getDayExercises);

function exercise(id: number, order: number, overrides: Partial<DayExercise> = {}): DayExercise {
  return {
    id,
    exercise_name: `Exercício ${id}`,
    category: null,
    details: null,
    weight: '40',
    last_session_weight: null,
    last_session_date: null,
    planned_sets: 3,
    planned_reps: '10',
    urls: null,
    order,
    ...overrides,
  };
}

// Deliberately out of order in the payload.
const day: DayExercises = {
  schedule_id: 10,
  training_type: 'Treino A',
  date: '2026-12-04',
  exercises: [exercise(3, 3), exercise(1, 1), exercise(2, 2)],
};

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function draftRow(exerciseId: number, overrides: Record<string, number | string> = {}) {
  return {
    schedule_id: 10,
    exercise_id: exerciseId,
    workout_date: '2026-12-04',
    loads: '["40"]',
    checked: '[false,false,false]',
    concluded_version: 0,
    saved_version: 0,
    dirty: 0,
    updated_at: 1,
    ...overrides,
  } as Parameters<typeof upsertDraft>[2];
}

const notify = () => act(async () => {
  for (const listener of [...mockListeners]) listener();
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
});

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(new Date('2026-12-04T12:00:00.000Z'));
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockUserId = 7;
  mockListeners = [];
  mockKick.mockReset();
  getDay.mockReset();
  closeWorkout();
  client = new QueryClient();
});
afterEach(() => {
  jest.useRealTimers();
  mockDb.close();
});

describe('TRAIN-01, TRAIN-10: ready', () => {
  it('is loading until the query answers', async () => {
    getDay.mockReturnValue(new Promise(() => undefined));

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    expect(result.current.status).toBe('loading');
    expect(result.current.exercises).toEqual([]);
  });

  it('lists the exercises in the order of `order`, with the training and the source', async () => {
    getDay.mockResolvedValue(day);

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.exercises.map((item) => item.id)).toEqual([1, 2, 3]);
    expect(result.current.training).toEqual({ scheduleId: 10, type: 'Treino A', date: '2026-12-04' });
    expect(result.current.source).toBe('network');
    expect(result.current.progress).toEqual({ done: 0, total: 3, text: '0 de 3 exercícios' });
  });

  it('TOG-14: counts the concluded exercises, sent or not', async () => {
    await upsertDraft(mockDb, '7', draftRow(1, { concluded_version: 1, saved_version: 1 }));
    const version = await enqueue(mockDb, '7', { schedule_id: 10, exercise_id: 2, payload: '{}', now: 1 });
    await upsertDraft(mockDb, '7', draftRow(2, { concluded_version: version }));
    getDay.mockResolvedValue(day);

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.progress).toEqual({ done: 2, total: 3, text: '2 de 3 exercícios' });

    await markDraftSaved(mockDb, '7', 10, 2, version);
    await mockDb.run('DELETE FROM outbox WHERE exercise_id = 2');
    await notify();

    expect(result.current.progress.text).toBe('2 de 3 exercícios');
  });

  it('TOG-14: a refused record does not count in the progress', async () => {
    const version = await enqueue(mockDb, '7', { schedule_id: 10, exercise_id: 2, payload: '{}', now: 1 });
    await upsertDraft(mockDb, '7', draftRow(2, { concluded_version: version }));
    await mockDb.run("UPDATE outbox SET status = 'attention' WHERE exercise_id = 2");
    getDay.mockResolvedValue(day);

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.progress.done).toBe(0);
  });

  it('TOG-09: passes when the day was read, so a newer record beats an older untouched draft', async () => {
    await upsertDraft(mockDb, '7', draftRow(1, { updated_at: 1 }));
    getDay.mockResolvedValue({
      ...day,
      exercises: day.exercises.map((item) => ({ ...item, recorded: item.id === 1 ? { actual_weight: '40', sets_completed: 1 } : null })),
    });

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.progress.done).toBe(1));
  });

  it('TRAIN-14: exposes when every exercise is saved', async () => {
    for (const id of [1, 2, 3]) await upsertDraft(mockDb, '7', draftRow(id, { concluded_version: 1, saved_version: 1 }));
    getDay.mockResolvedValue(day);

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.allSaved).toBe(true);
    expect(result.current.progress.text).toBe('3 de 3 exercícios');
  });

  it('TRAIN-17: restores the stored draft over the server data', async () => {
    await upsertDraft(mockDb, '7', draftRow(1, { loads: '["77"]', checked: '[true,false,false]' }));
    getDay.mockResolvedValue(day);

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(draftStore.getState().items[1]).toMatchObject({ loads: ['77', '77', '77'], checked: [true, false, false] });
    expect(draftStore.getState().items[2].loads).toEqual(['40', '40', '40']);
  });

  it('what the student typed after the load is not overwritten when the data is fetched again', async () => {
    getDay.mockResolvedValue(day);
    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(async () => {
      await setLoad(1, 0, '99');
    });

    getDay.mockResolvedValue({ ...day, exercises: day.exercises.map((item) => ({ ...item, weight: '10' })) });
    await act(async () => {
      await client.invalidateQueries();
    });
    await waitFor(() => expect(getDay).toHaveBeenCalledTimes(2));
    await act(async () => {
      for (let i = 0; i < 20; i += 1) await Promise.resolve();
    });

    expect(result.current.status).toBe('ready');
    expect(draftStore.getState().items[1].loads[0]).toBe('99');
    expect(draftStore.getState().items[2].loads[0]).toBe('40');
  });
});

describe('TRAIN-21: stored copy', () => {
  it('is ready with source cache and the time of the last update', async () => {
    const storedAt = new Date('2026-12-04T09:30:00.000Z').getTime();
    await putResponse(mockDb, '7', 'exercises:2026-12-04', day, storedAt);
    getDay.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.source).toBe('cache');
    expect(result.current.fetchedAt).toBe(storedAt);
  });
});

describe('states of the query', () => {
  it('TRAIN-02: invalid date', async () => {
    const { result } = await renderHook(() => useWorkout('2026-02-30'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('invalid'));
    expect(result.current.message).toBe('Data inválida.');
    expect(getDay).not.toHaveBeenCalled();
  });

  it('TRAIN-03: nothing scheduled', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('none'));
    expect(result.current.message).toBe('Nenhum treino agendado para este dia.');
    expect(result.current.exercises).toEqual([]);
  });

  it('TRAIN-22: offline with nothing stored', async () => {
    getDay.mockRejectedValue(new AppApiError('network'));

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('offline-empty'), { timeout: 30_000 });
    expect(result.current.message).toBe('Sem conexão e este treino ainda não foi baixado.');
    expect(result.current.exercises).toEqual([]);
  });

  it('a response outside the schema is an error with no partial data', async () => {
    getDay.mockRejectedValue(new AppApiError('invalid_response'));

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('error'), { timeout: 30_000 });
    expect(result.current.message).toBe('Não foi possível carregar o treino.');
    expect(result.current.exercises).toEqual([]);
    expect(result.current.training).toBeNull();
  });

  it('a server failure without a stored copy is an error', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 500 }));

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('error'), { timeout: 30_000 });
  });

  it('an empty workout is empty, with its own message and nothing to run', async () => {
    getDay.mockResolvedValue({ ...day, exercises: [] });

    const { result } = await renderHook(() => useWorkout('2026-12-04'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('empty'));
    expect(result.current.message).toBe('Este treino não tem exercícios.');
    expect(result.current.exercises).toEqual([]);
  });
});

describe('partial-finish: what the hook tells', () => {
  async function ready(response: DayExercises) {
    getDay.mockResolvedValue(response);
    const hook = await renderHook(() => useWorkout('2026-12-04'), { wrapper });
    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    return hook;
  }

  it('SHOW-06: can skip only when the server says so', async () => {
    expect((await ready(day)).result.current.canSkip).toBe(false);
    client.clear();
    closeWorkout();
    expect((await ready({ ...day, can_skip: true })).result.current.canSkip).toBe(true);
  });

  it('PART-06: a skipped exercise concludes the workout and does not count as done', async () => {
    await upsertDraft(mockDb, '7', draftRow(1, { concluded_version: 1, saved_version: 1 }));
    await upsertDraft(mockDb, '7', draftRow(2, { concluded_version: 1, saved_version: 1, skip_reason: '' }));
    await upsertDraft(mockDb, '7', draftRow(3, { concluded_version: 1, saved_version: 1, skip_reason: 'pain' }));

    const { result } = await ready(day);

    await waitFor(() => expect(result.current.skipped).toBe(2));
    expect(result.current.progress).toEqual({ done: 1, total: 3, text: '1 de 3 exercícios' });
    expect(result.current.concluded).toBe(true);
    expect(result.current.allSaved).toBe(true);
  });
});
