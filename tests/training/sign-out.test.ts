import { closeWorkout, concludeExercise, draftStore, openWorkout } from '@/features/training/draft-store';
import { inspectBeforeSignOut, signOutDiscarding } from '@/features/training/sign-out';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { enqueue, markAttention, markSending } from '@/services/local-store/outbox-repo';
import { putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;
const mockEnd = jest.fn();

jest.mock('@/features/report/file', () => ({ removeReports: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn() }),
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { end: (reason: string) => mockEnd(reason) },
}));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: { Light: 'light' } }));

const draft = (exerciseId: number) => ({
  schedule_id: 10,
  exercise_id: exerciseId,
  workout_date: '2026-12-04',
  loads: '["40"]',
  checked: '[true]',
  concluded_version: 1,
  saved_version: 0,
  dirty: 0,
  updated_at: 1,
});

async function seed(userId: string) {
  await enqueue(mockDb, userId, { schedule_id: 10, exercise_id: 1, payload: '{}', now: 1 });
  await enqueue(mockDb, userId, { schedule_id: 10, exercise_id: 2, payload: '{}', now: 1 });
  await enqueue(mockDb, userId, { schedule_id: 10, exercise_id: 3, payload: '{}', now: 1 });
  await markSending(mockDb, userId, 10, 2);
  await markSending(mockDb, userId, 10, 3);
  await markAttention(mockDb, userId, 10, 3, 422);
  await upsertDraft(mockDb, userId, draft(1));
  await putResponse(mockDb, userId, 'exercises:2026-12-04', { ok: true }, 1);
}

const count = async (table: string, userId: string) =>
  (await mockDb.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`, [userId]))!.n;

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockEnd.mockReset();
});
afterEach(() => {
  jest.restoreAllMocks();
  mockDb.close();
});

describe('TRAIN-39: inspectBeforeSignOut', () => {
  it('counts the pending, sending and attention items of the current user only', async () => {
    await seed('7');
    await seed('8');

    expect(await inspectBeforeSignOut('7')).toEqual({ unsent: 3 });
  });

  it('is zero when nothing is queued', async () => {
    expect(await inspectBeforeSignOut('7')).toEqual({ unsent: 0 });
  });
});

describe('TRAIN-42: signOutDiscarding', () => {
  it('erases the drafts, queue and stored responses of the user, then ends the session with the user reason', async () => {
    await seed('7');
    await seed('8');
    let leftWhenEnded: number | null = null;
    mockEnd.mockImplementation(async () => {
      leftWhenEnded = (await count('drafts', '7')) + (await count('outbox', '7')) + (await count('response_cache', '7'));
    });

    await signOutDiscarding('7');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mockEnd).toHaveBeenCalledTimes(1);
    expect(mockEnd).toHaveBeenCalledWith('user');
    expect(leftWhenEnded).toBe(0);
    expect(await count('outbox', '8')).toBe(3);
    expect(await count('drafts', '8')).toBe(1);
    expect(await count('response_cache', '8')).toBe(1);
  });

  it('a failure to erase never blocks the sign-out', async () => {
    await seed('7');
    jest.spyOn(mockDb, 'transaction').mockRejectedValue(new Error('disk error'));

    await expect(signOutDiscarding('7')).resolves.toBeUndefined();

    expect(mockEnd).toHaveBeenCalledWith('user');
  });

  it('TRAIN-43: with nothing queued it erases drafts and stored responses and ends the session', async () => {
    await upsertDraft(mockDb, '7', { ...draft(1), saved_version: 1 });
    await putResponse(mockDb, '7', 'cycle-trainings', [], 1);

    await signOutDiscarding('7');

    expect(await count('drafts', '7')).toBe(0);
    expect(await count('response_cache', '7')).toBe(0);
    expect(mockEnd).toHaveBeenCalledWith('user');
  });

  it('forgets the open workout in memory so a later login does not see erased drafts', async () => {
    await openWorkout({
      userId: '7',
      scheduleId: 10,
      workoutDate: '2026-12-04',
      exercises: [
        { id: 1, exercise_name: 'A', category: null, details: null, weight: '40', last_session_weight: null, last_session_date: null, planned_sets: 1, planned_reps: '10', urls: null, order: 1 },
      ],
    });
    expect(draftStore.getState().userId).toBe('7');

    await signOutDiscarding('7');

    expect(draftStore.getState().userId).toBeNull();
    expect(draftStore.getState().items).toEqual({});
  });
});

describe('partial-finish: signing out forgets the held conclusion', () => {
  const one = {
    userId: '7',
    scheduleId: 10,
    workoutDate: '2026-12-04',
    exercises: [
      {
        id: 1,
        exercise_name: 'Supino',
        category: null,
        details: null,
        weight: '40',
        last_session_weight: null,
        last_session_date: null,
        planned_sets: 3,
        planned_reps: '10',
        urls: null,
        order: 1,
      },
    ],
  };

  it('the same account signing in again does not find it', async () => {
    await openWorkout(one);
    await concludeExercise(1);
    expect(draftStore.getState().held).toBe(1);
    closeWorkout();

    await signOutDiscarding('7');
    await openWorkout(one);

    expect(draftStore.getState().held).toBeNull();
  });
});

it('REL-14: signing out erases the report left on the device', async () => {
  const { removeReports } = jest.requireMock('@/features/report/file') as { removeReports: jest.Mock };
  removeReports.mockClear();

  await signOutDiscarding('7');

  expect(removeReports).toHaveBeenCalled();
});
