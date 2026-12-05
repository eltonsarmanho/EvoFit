import NetInfo from '@react-native-community/netinfo';

import { addDaysIso, localIsoDate } from '@/features/training/domain/dates';
import { getOutbox, startOutboxSession } from '@/features/training/outbox';
import { postExecution } from '@/services/endpoints/diary';
import * as draftsRepo from '@/services/local-store/drafts-repo';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';
import * as userData from '@/services/local-store/user-data';
import { createSessionManager, type SessionManager } from '@/services/session/session-manager';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { createMemorySessionStorage } from '../support/memory-session-storage';

let mockDb: TestDb;
let mockManager: SessionManager;

jest.mock('@react-native-community/netinfo', () =>
  jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),
);
jest.mock('@/features/auth/session', () => ({
  get sessionManager() {
    return mockManager;
  },
}));
jest.mock('@/services/local-store/expo-sqlite-db', () => ({
  openLocalDb: () => Promise.resolve(mockDb),
}));
jest.mock('@/services/endpoints/diary', () => ({ postExecution: jest.fn() }));

const sendMock = postExecution as unknown as jest.Mock;
const netInfoAdd = NetInfo.addEventListener as unknown as jest.Mock;

const idle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const settle = async () => {
  await idle();
  await idle();
};

const userA = { id: 1, name: 'Ana', email: 'ana@example.com', admin: false, super_admin: false };
const userB = { id: 2, name: 'Bia', email: 'bia@example.com', admin: false, super_admin: false };
const tokens = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1' };

let release: (() => void)[];

async function conclude(userId: string, exerciseId: number, weight = '40') {
  const payload = { schedule_id: 10, exercise_id: exerciseId, actual_weight: weight };
  const version = await enqueue(mockDb, userId, {
    schedule_id: 10,
    exercise_id: exerciseId,
    payload: JSON.stringify(payload),
    now: Date.now() - 1000,
  });
  await upsertDraft(mockDb, userId, {
    schedule_id: 10,
    exercise_id: exerciseId,
    workout_date: '2026-12-04',
    loads: JSON.stringify([weight]),
    checked: '[true]',
    concluded_version: version,
    saved_version: 0,
    dirty: 0,
    updated_at: Date.now(),
  });
}

const count = async (table: string, userId: string) =>
  (await mockDb.first<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table} WHERE user_id = ?`, [userId]))!.total;
const sentExercises = () => sendMock.mock.calls.map(([payload]) => (payload as { exercise_id: number }).exercise_id);

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockManager = createSessionManager({
    storage: createMemorySessionStorage(),
    effects: { revoke: jest.fn(), resetCache: jest.fn() },
  });
  await mockManager.restore(); // empty storage: anonymous
  sendMock.mockReset().mockResolvedValue(undefined);
  netInfoAdd.mockClear();
  release = [];
});
afterEach(() => {
  release.forEach((fn) => fn());
  jest.restoreAllMocks();
  getOutbox().stop();
  mockDb.close();
});

function start() {
  const stop = startOutboxSession();
  release.push(stop);
  return stop;
}

describe('authenticating (TRAIN-36, TRAIN-18)', () => {
  it('TRAIN-36: erases the data of another user before the outbox starts for the new one', async () => {
    await conclude('1', 1, '40');
    await mockDb.run("INSERT INTO response_cache (user_id, key, body, fetched_at) VALUES ('1', 'cycle-trainings', '[]', 1)");
    await conclude('2', 7, '70');
    let ownerRowsWhenSending = -1;
    sendMock.mockImplementation(async () => {
      ownerRowsWhenSending =
        (await count('drafts', '1')) + (await count('outbox', '1')) + (await count('response_cache', '1'));
    });
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    expect(sentExercises()).toEqual([7]);
    expect(ownerRowsWhenSending).toBe(0);
    expect(await count('drafts', '1')).toBe(0);
    expect(await count('outbox', '1')).toBe(0);
    expect(await count('response_cache', '1')).toBe(0);
    expect(await count('drafts', '2')).toBe(1);
  });

  it('TRAIN-18: a failed purge does not stop the new user, and the other user rows are never sent', async () => {
    await conclude('1', 1, '40');
    await conclude('2', 7, '70');
    jest.spyOn(userData, 'purgeOtherUsers').mockRejectedValue(new Error('disk'));
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    expect(sentExercises()).toEqual([7]);
    expect(await count('outbox', '1')).toBe(1);
  });

  it('TRAIN-36: starts at once when subscribing with a user already authenticated', async () => {
    await mockManager.signIn(userB, tokens);
    await conclude('2', 7, '70');
    start();
    await settle();
    expect(sentExercises()).toEqual([7]);
  });

  it('TRAIN-36: a session that ends before the purge finishes never starts the outbox', async () => {
    await conclude('2', 7, '70');
    let finishPurge!: () => void;
    jest.spyOn(userData, 'purgeOtherUsers').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishPurge = resolve;
        }),
    );
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    mockManager.end('user');
    finishPurge();
    await settle();
    getOutbox().kick();
    await settle();
    expect(sendMock).not.toHaveBeenCalled();
    expect(await count('outbox', '2')).toBe(1);
  });

  it('TRAIN-18: refreshing tokens or the profile of the same user does not restart the outbox', async () => {
    const outbox = getOutbox();
    const startSpy = jest.spyOn(outbox, 'start');
    const stopSpy = jest.spyOn(outbox, 'stop');
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    const stopsAfterLogin = stopSpy.mock.calls.length;
    const generation = mockManager.getCurrent()!.generation;
    mockManager.updateUser(generation, { ...userB, name: 'Bia Lima' });
    await settle();
    expect(startSpy).toHaveBeenCalledTimes(1);
    expect(stopSpy.mock.calls.length).toBe(stopsAfterLogin);
  });
});

describe('purging old confirmed drafts when the session starts (TRAIN-23)', () => {
  const old = () => addDaysIso(localIsoDate(new Date()), -10);
  const draftRow = (userId: string, exerciseId: number, concluded: number, saved: number, date = old()) =>
    upsertDraft(mockDb, userId, {
      schedule_id: 10,
      exercise_id: exerciseId,
      workout_date: date,
      loads: '["40"]',
      checked: '[true]',
      concluded_version: concluded,
      saved_version: saved,
      dirty: 0,
      updated_at: Date.now(),
    });
  const exercises = async (userId: string) =>
    (await mockDb.all<{ exercise_id: number }>('SELECT exercise_id FROM drafts WHERE user_id = ? ORDER BY exercise_id', [userId])).map(
      (row) => row.exercise_id,
    );

  it('deletes the old confirmed draft of the user and keeps unconfirmed, newer-conclusion and recent ones', async () => {
    await draftRow('2', 1, 1, 1); // old and confirmed: purged
    await draftRow('2', 2, 0, 0); // old, never concluded: kept
    await draftRow('2', 3, 2, 1); // old, newer conclusion than the confirmed one: kept
    await draftRow('2', 4, 1, 1, localIsoDate(new Date())); // confirmed but recent: kept
    await conclude('2', 5, '70'); // queued, not confirmed: kept
    await draftRow('1', 1, 1, 1); // another user: purged by TRAIN-36, not by this rule
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    expect(await exercises('2')).toEqual([2, 3, 4, 5]);
  });

  it('a failing purge never blocks the outbox', async () => {
    await conclude('2', 7, '70');
    jest.spyOn(draftsRepo, 'purgeConfirmedDraftsOlderThan').mockRejectedValue(new Error('disk'));
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    expect(sentExercises()).toEqual([7]);
  });
});

describe('ending the session (TRAIN-37)', () => {
  it.each(['expired', 'trainer'] as const)('TRAIN-37: ends by %s: nothing more is sent and the rows stay', async (reason) => {
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    mockManager.end(reason);
    await conclude('2', 7, '70');
    getOutbox().kick();
    await settle();
    getOutbox().kick({ resetWait: true });
    await settle();
    expect(sendMock).not.toHaveBeenCalled();
    expect(await count('outbox', '2')).toBe(1);
    expect(await count('drafts', '2')).toBe(1);
  });

  it('TRAIN-37: items queued before the session ended are kept untouched', async () => {
    await conclude('2', 7, '70');
    start();
    await mockManager.signIn(userB, tokens);
    mockManager.end('expired');
    await settle();
    expect(await count('outbox', '2')).toBe(1);
    expect(await count('drafts', '2')).toBe(1);
  });

  it('TRAIN-37: when the same user signs in again, the queue is sent', async () => {
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    mockManager.end('expired');
    await conclude('2', 7, '70');
    await settle();
    expect(sendMock).not.toHaveBeenCalled();
    await mockManager.signIn(userB, tokens);
    await settle();
    expect(sentExercises()).toEqual([7]);
    expect(await count('outbox', '2')).toBe(0);
    expect(await count('drafts', '2')).toBe(1);
  });

  it('TRAIN-37: a different user signing in after the end erases the first user data', async () => {
    start();
    await mockManager.signIn(userB, tokens);
    await settle();
    mockManager.end('expired');
    await conclude('2', 7, '70');
    await mockManager.signIn(userA, tokens);
    await settle();
    expect(sendMock).not.toHaveBeenCalled();
    expect(await count('outbox', '2')).toBe(0);
    expect(await count('drafts', '2')).toBe(0);
  });
});

describe('binding (idempotent start)', () => {
  it('connects once however many times it is asked, and lets go with the last caller', async () => {
    const startSpy = jest.spyOn(getOutbox(), 'start');
    const stopFirst = start();
    const stopSecond = start();
    expect(netInfoAdd).toHaveBeenCalledTimes(1);
    await mockManager.signIn(userB, tokens);
    await settle();
    expect(startSpy).toHaveBeenCalledTimes(1);

    stopFirst();
    stopFirst();
    await conclude('2', 7, '70');
    getOutbox().kick();
    await settle();
    expect(sentExercises()).toEqual([7]); // still bound: the second caller is alive

    stopSecond();
    await conclude('2', 8, '80');
    getOutbox().kick();
    await settle();
    expect(sentExercises()).toEqual([7]); // unbound and stopped
    expect(await count('outbox', '2')).toBe(1);
  });

  it('can be started again after being undone (a remounted layout)', async () => {
    const stop = start();
    stop();
    await mockManager.signIn(userB, tokens);
    await conclude('2', 7, '70');
    await settle();
    expect(sendMock).not.toHaveBeenCalled();
    start();
    await settle();
    expect(sentExercises()).toEqual([7]);
    expect(netInfoAdd).toHaveBeenCalledTimes(2);
  });

  it('getOutbox always returns the same outbox', () => {
    expect(getOutbox()).toBe(getOutbox());
  });
});
