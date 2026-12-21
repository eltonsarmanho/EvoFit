import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useDayDetail, type DayDetail } from '@/features/diary/use-day-detail';
import { AppApiError } from '@/services/api/errors';
import {
  getCalendarMonth,
  getDayExercises,
  getExecutions,
  type CalendarMonth,
  type DayExercise,
  type DayExercises,
  type Execution,
} from '@/services/endpoints/diary';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;
let mockUserId = 7;

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ subscribe: () => () => undefined }),
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: mockUserId } } }) },
}));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getDayExercises: jest.fn(),
  getExecutions: jest.fn(),
  getCalendarMonth: jest.fn(),
}));

const getDay = jest.mocked(getDayExercises);
const getExec = jest.mocked(getExecutions);
const getMonth = jest.mocked(getCalendarMonth);

function exercise(id: number, order: number, patch: Partial<DayExercise> = {}): DayExercise {
  return {
    id,
    exercise_name: `Exercício ${id}`,
    category: null,
    details: null,
    weight: null,
    last_session_weight: null,
    last_session_date: null,
    planned_sets: 3,
    planned_reps: '10',
    urls: null,
    order,
    ...patch,
  };
}

function workout(exercises: DayExercise[]): DayExercises {
  return { schedule_id: 10, training_type: 'Treino A', date: '2026-12-02', exercises };
}

const month: CalendarMonth = {
  days: [
    { date: '2026-12-02', scheduled_training: 'Treino A', has_heart_rate_data: true, avg_hr: 140, max_hr: 171, intensity_zone: 'Zona 3', calories: 320 },
  ],
};

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function draftRow(exerciseId: number, patch: Record<string, unknown> = {}) {
  return {
    schedule_id: 10,
    exercise_id: exerciseId,
    workout_date: '2026-12-02',
    loads: '["40"]',
    checked: '[true,true,false]',
    concluded_version: 1,
    saved_version: 0,
    dirty: 0,
    updated_at: 1,
    ...patch,
  };
}

async function settled(date = '2026-12-02') {
  const hook = await renderHook(() => useDayDetail(date), { wrapper });
  await waitFor(() => expect(hook.result.current.status).not.toBe('loading'), { timeout: 30_000 });
  return hook.result;
}

function ready(detail: DayDetail) {
  if (detail.status !== 'ready') throw new Error(`expected ready, got ${detail.status}`);
  return detail;
}

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockUserId = 7;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  getDay.mockReset();
  getExec.mockReset();
  getMonth.mockReset();
  getMonth.mockResolvedValue(month);
  getExec.mockResolvedValue([]);
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

describe('DIARY-14: invalid date', () => {
  it.each(['2026-13-01', '2026-02-30', 'abc', ''])('%j is invalid and calls nothing', async (date) => {
    const result = await settled(date);
    expect(result.current).toEqual({ status: 'invalid' });
    expect(getDay).not.toHaveBeenCalled();
    expect(getExec).not.toHaveBeenCalled();
    expect(getMonth).not.toHaveBeenCalled();
  });
});

describe('DIARY-15, DIARY-16, DIARY-17: registered loads', () => {
  it('lists the exercises by order with the registered load, bodyweight and none', async () => {
    getDay.mockResolvedValue(workout([exercise(3, 3), exercise(1, 1), exercise(2, 2)]));
    getExec.mockResolvedValue([
      { exercise_id: 1, actual_weight: '40-45kg', sets_completed: 3 },
      { exercise_id: 2, actual_weight: '', sets_completed: null },
    ] satisfies Execution[]);

    const detail = ready((await settled()).current);

    expect(getExec).toHaveBeenCalledWith(10);
    expect(detail.trainingType).toBe('Treino A');
    expect(detail.rows.map((row) => row.exercise.id)).toEqual([1, 2, 3]);
    expect(detail.rows.map((row) => row.load)).toEqual([
      { kind: 'registered', text: '40-45kg', sets: 3 },
      { kind: 'registered', text: 'Peso corporal', sets: null },
      { kind: 'none' },
    ]);
    expect(detail.loadsFailed).toBe(false);
    expect(detail.source).toBe('network');
  });
});

describe('DIARY-18: the suggested weight is never a registered load', () => {
  it('an exercise with weight filled and no execution is none', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1, { weight: '40-42.5-45kg', last_session_weight: '38kg' })]));
    getExec.mockResolvedValue([]);

    const detail = ready((await settled()).current);

    expect(detail.rows[0].load).toEqual({ kind: 'none' });
    expect(JSON.stringify(detail.rows[0].load)).not.toContain('40');
  });
});

describe('DIARY-19: pending drafts of the device', () => {
  it('a concluded unconfirmed draft is pending, with the load in the send format', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1, { planned_reps: '12-10-8' })]));
    await upsertDraft(mockDb, '7', draftRow(1, { loads: '["40","42.5","45"]', checked: '[true,true,false]' }));

    const detail = ready((await settled()).current);

    expect(detail.rows[0].load).toEqual({ kind: 'pending', text: '40-42.5-45kg', sets: 2 });
  });

  it('a draft already confirmed by the server is not pending', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    await upsertDraft(mockDb, '7', draftRow(1, { saved_version: 1 }));

    expect(ready((await settled()).current).rows[0].load).toEqual({ kind: 'none' });
  });

  it('a draft never concluded is not pending', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    await upsertDraft(mockDb, '7', draftRow(1, { concluded_version: 0 }));

    expect(ready((await settled()).current).rows[0].load).toEqual({ kind: 'none' });
  });

  it('a newer conclusion than the saved one is pending', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    await upsertDraft(mockDb, '7', draftRow(1, { concluded_version: 3, saved_version: 2 }));

    expect(ready((await settled()).current).rows[0].load).toMatchObject({ kind: 'pending', text: '40' });
  });

  it('an empty load is pending as bodyweight', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    await upsertDraft(mockDb, '7', draftRow(1, { loads: '[""]' }));

    expect(ready((await settled()).current).rows[0].load).toMatchObject({ kind: 'pending', text: 'Peso corporal' });
  });

  it('a malformed draft is ignored', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    await upsertDraft(mockDb, '7', draftRow(1, { loads: 'not json' }));

    expect(ready((await settled()).current).rows[0].load).toEqual({ kind: 'none' });
  });

  it('uses only the drafts of the current user (AD-004)', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    await upsertDraft(mockDb, '8', draftRow(1));

    expect(ready((await settled()).current).rows[0].load).toEqual({ kind: 'none' });
  });

  it('the server execution wins over a draft of the same exercise', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    getExec.mockResolvedValue([{ exercise_id: 1, actual_weight: '50kg', sets_completed: 3 }]);
    await upsertDraft(mockDb, '7', draftRow(1));

    expect(ready((await settled()).current).rows[0].load).toMatchObject({ kind: 'registered', text: '50kg' });
  });
});

describe('DIARY-20: no workout', () => {
  it('404 resolves none', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
    const result = await settled();
    expect(result.current.status).toBe('none');
    expect(getExec).not.toHaveBeenCalled();
  });

  it('an empty list resolves none', async () => {
    getDay.mockResolvedValue(workout([]));
    expect((await settled()).current.status).toBe('none');
  });

  it('an invalid response resolves none', async () => {
    getDay.mockRejectedValue(new AppApiError('invalid_response'));
    expect((await settled()).current.status).toBe('none');
  });

  it('a none day still carries the heart-rate block', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
    const result = await settled();
    expect(result.current).toMatchObject({ status: 'none', heartRate: { avg_hr: 140, intensity_zone: 'Zona 3' } });
  });
});

describe('DIARY-24: executions failing', () => {
  it('flags loadsFailed and no row becomes none', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1), exercise(2, 2)]));
    getExec.mockRejectedValue(new AppApiError('network'));

    const detail = ready((await settled()).current);

    expect(detail.loadsFailed).toBe(true);
    expect(detail.rows.map((row) => row.load.kind)).toEqual(['unknown', 'unknown']);
    expect(detail.rows.some((row) => row.load.kind === 'none')).toBe(false);
  });

  it('a pending draft still shows while the executions fail', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1), exercise(2, 2)]));
    getExec.mockRejectedValue(new AppApiError('http', { status: 500 }));
    await upsertDraft(mockDb, '7', draftRow(2));

    const detail = ready((await settled()).current);

    expect(detail.rows.map((row) => row.load.kind)).toEqual(['unknown', 'pending']);
  });
});

describe('DIARY-25: the day fails', () => {
  it('without a stored copy a server failure is an error', async () => {
    getDay.mockRejectedValue(new AppApiError('network'));
    expect((await settled()).current.status).toBe('error');
  });

  it('a 4xx other than 404 is an error', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 403 }));
    expect((await settled()).current.status).toBe('error');
  });
});

describe('heart-rate block is optional', () => {
  it('comes from the day of the month', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    const detail = ready((await settled()).current);
    expect(getMonth).toHaveBeenCalledWith(2026, 12);
    expect(detail.heartRate).toMatchObject({ date: '2026-12-02', avg_hr: 140, max_hr: 171, calories: 320 });
  });

  it('an unavailable month is no error and no block', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    getMonth.mockRejectedValue(new AppApiError('http', { status: 500 }));

    const detail = ready((await settled()).current);

    expect(detail.heartRate).toBeNull();
    expect(detail.rows[0].load).toEqual({ kind: 'none' });
  });

  it('a month without the day gives no block', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    getMonth.mockResolvedValue({ days: [] });
    expect(ready((await settled()).current).heartRate).toBeNull();
  });
});

describe('partial-finish: skipped exercises (SHOW-03)', () => {
  it('a skipped record of the server has its reason and no load', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1), exercise(2, 2)]));
    getExec.mockResolvedValue([
      { exercise_id: 1, actual_weight: '', sets_completed: 0, status: 'skipped', skip_reason: 'pain' },
      { exercise_id: 2, actual_weight: '', sets_completed: 0, status: 'skipped', skip_reason: null },
    ]);

    const detail = ready((await settled()).current);

    expect(detail.rows.map((row) => row.load)).toEqual([
      { kind: 'skipped', reason: 'pain', pending: false },
      { kind: 'skipped', reason: '', pending: false },
    ]);
  });

  it('one still waiting to be sent is skipped and pending', async () => {
    getDay.mockResolvedValue(workout([exercise(1, 1)]));
    getExec.mockResolvedValue([]);
    await upsertDraft(mockDb, '7', draftRow(1, { skip_reason: 'no_time' }));

    expect(ready((await settled()).current).rows[0].load).toEqual({ kind: 'skipped', reason: 'no_time', pending: true });
  });
});
