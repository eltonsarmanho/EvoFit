import type { OutboxRow } from '@/services/local-store/local-db';
import { migrate } from '@/services/local-store/migrations';
import {
  countUnsent,
  enqueue,
  getOutboxItem,
  listBySchedule,
  markAttention,
  markRetry,
  markSending,
  nextDue,
  nextWakeAt,
  remove,
  requeue,
  resetSendingToPending,
  wakePending,
} from '@/services/local-store/outbox-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let db: TestDb;
beforeEach(async () => {
  db = await createSqliteDb();
  await migrate(db);
});
afterEach(() => db.close());

const item = (payload = '{"actual_weight":"40"}', exercise_id = 1, now = 1000, schedule_id = 10) => ({
  schedule_id,
  exercise_id,
  payload,
  now,
});

async function rows(userId: string): Promise<OutboxRow[]> {
  return db.all<OutboxRow>('SELECT * FROM outbox WHERE user_id = ? ORDER BY schedule_id, exercise_id', [userId]);
}

/** Puts a stored item in a given state by SQL, independent of the transition functions. */
async function force(userId: string, set: string): Promise<void> {
  await db.run(`UPDATE outbox SET ${set} WHERE user_id = ?`, [userId]);
}

describe('enqueue (TRAIN-24, TRAIN-33)', () => {
  it('creates a pending item with version 1 and the payload', async () => {
    expect(await enqueue(db, 'u1', item())).toBe(1);
    expect(await rows('u1')).toEqual([
      {
        user_id: 'u1',
        schedule_id: 10,
        exercise_id: 1,
        payload: '{"actual_weight":"40"}',
        version: 1,
        status: 'pending',
        sent_version: null,
        attempts: 0,
        next_attempt_at: 1000,
        last_status: null,
        enqueued_at: 1000,
      },
    ]);
  });

  it('keeps a single row per key with the newest payload and an incremented version', async () => {
    await enqueue(db, 'u1', item('{"actual_weight":"40"}'));
    expect(await enqueue(db, 'u1', item('{"actual_weight":"45"}', 1, 2000))).toBe(2);
    const stored = await rows('u1');
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ payload: '{"actual_weight":"45"}', version: 2, status: 'pending', attempts: 0 });
  });

  it('increments the version even when the same state is concluded twice', async () => {
    await enqueue(db, 'u1', item());
    await enqueue(db, 'u1', item());
    const stored = await rows('u1');
    expect(stored).toHaveLength(1);
    expect(stored[0].version).toBe(2);
  });

  it('resets a pending item that was backing off to a fresh pending one', async () => {
    await enqueue(db, 'u1', item());
    await force('u1', 'attempts = 3, next_attempt_at = 99000');
    await enqueue(db, 'u1', item('{"actual_weight":"50"}', 1, 5000));
    expect((await rows('u1'))[0]).toMatchObject({ status: 'pending', attempts: 0, next_attempt_at: 5000, version: 2 });
  });

  it('keeps status sending and sent_version when the row is in flight, changing only payload and version', async () => {
    await enqueue(db, 'u1', item('{"actual_weight":"40"}'));
    await force('u1', "status = 'sending', sent_version = 1");
    expect(await enqueue(db, 'u1', item('{"actual_weight":"45"}', 1, 2000))).toBe(2);
    expect((await rows('u1'))[0]).toMatchObject({
      status: 'sending',
      sent_version: 1,
      version: 2,
      payload: '{"actual_weight":"45"}',
      enqueued_at: 1000,
    });
  });

  it('puts an attention item back to pending when the exercise is concluded again', async () => {
    await enqueue(db, 'u1', item());
    await force('u1', "status = 'attention', last_status = 422");
    await enqueue(db, 'u1', item('{"actual_weight":"41"}', 1, 3000));
    expect((await rows('u1'))[0]).toMatchObject({ status: 'pending', last_status: null, attempts: 0 });
  });

  it('does not mix the keys of different users', async () => {
    await enqueue(db, 'u1', item('{"a":1}'));
    await enqueue(db, 'u2', item('{"a":2}'));
    await enqueue(db, 'u2', item('{"a":3}'));
    expect(await rows('u1')).toEqual([expect.objectContaining({ payload: '{"a":1}', version: 1 })]);
    expect(await rows('u2')).toEqual([expect.objectContaining({ payload: '{"a":3}', version: 2 })]);
  });

  it('propagates a database failure', async () => {
    await db.run('DROP TABLE outbox');
    await expect(enqueue(db, 'u1', item())).rejects.toThrow();
  });
});

describe('nextDue (TRAIN-28, TRAIN-29)', () => {
  it('returns the oldest pending item due, ignoring sending, attention and not yet due ones', async () => {
    await enqueue(db, 'u1', item('{"n":"sending"}', 1, 100));
    await markSending(db, 'u1', 10, 1);
    await enqueue(db, 'u1', item('{"n":"attention"}', 2, 200));
    await markSending(db, 'u1', 10, 2);
    await markAttention(db, 'u1', 10, 2, 400);
    await enqueue(db, 'u1', item('{"n":"later"}', 3, 300));
    await markSending(db, 'u1', 10, 3);
    await markRetry(db, 'u1', 10, 3, 1, 10_000);
    await enqueue(db, 'u1', item('{"n":"second"}', 5, 500));
    await enqueue(db, 'u1', item('{"n":"first"}', 4, 400));

    expect((await nextDue(db, 'u1', 5000))?.payload).toBe('{"n":"first"}');
    expect((await nextDue(db, 'u1', 10_000))?.payload).toBe('{"n":"later"}');
  });

  it('includes an item due exactly now and returns null when nothing is due', async () => {
    await enqueue(db, 'u1', item('{}', 1, 1000));
    expect(await nextDue(db, 'u1', 999)).toBeNull();
    expect((await nextDue(db, 'u1', 1000))?.exercise_id).toBe(1);
  });

  it('never returns the item of another user', async () => {
    await enqueue(db, 'u2', item());
    expect(await nextDue(db, 'u1', 99_999)).toBeNull();
  });
});

describe('markSending / markRetry / markAttention / requeue (TRAIN-28, TRAIN-29, TRAIN-30)', () => {
  beforeEach(async () => {
    await enqueue(db, 'u1', item());
    await enqueue(db, 'u2', item());
    await markSending(db, 'u1', 10, 1);
  });

  it('markSending records the version in flight', async () => {
    expect((await rows('u1'))[0]).toMatchObject({ status: 'sending', sent_version: 1 });
  });

  it('markRetry stores attempts and next_attempt_at and returns the item to pending', async () => {
    await markRetry(db, 'u1', 10, 1, 2, 45_000);
    expect((await rows('u1'))[0]).toMatchObject({
      status: 'pending',
      sent_version: null,
      attempts: 2,
      next_attempt_at: 45_000,
    });
  });

  it('markAttention stores last_status and takes the item out of the automatic queue', async () => {
    await markAttention(db, 'u1', 10, 1, 404);
    expect((await rows('u1'))[0]).toMatchObject({ status: 'attention', last_status: 404, sent_version: null });
    expect(await nextDue(db, 'u1', Number.MAX_SAFE_INTEGER)).toBeNull();
  });

  it('requeue returns an attention item to pending with attempts 0, due immediately', async () => {
    await markRetry(db, 'u1', 10, 1, 4, 300_000);
    await markSending(db, 'u1', 10, 1);
    await markAttention(db, 'u1', 10, 1, 422);
    await requeue(db, 'u1', 10, 1);
    expect((await rows('u1'))[0]).toMatchObject({
      status: 'pending',
      attempts: 0,
      next_attempt_at: 0,
      last_status: null,
    });
    expect((await nextDue(db, 'u1', 0))?.exercise_id).toBe(1);
  });

  it('never changes the item of another user', async () => {
    await markRetry(db, 'u1', 10, 1, 2, 45_000);
    await markAttention(db, 'u1', 10, 1, 400);
    await requeue(db, 'u1', 10, 1);
    await markSending(db, 'u1', 10, 1);
    expect((await rows('u2'))[0]).toMatchObject({ status: 'pending', attempts: 0, sent_version: null, last_status: null });
  });
});

describe('remove (TRAIN-33)', () => {
  it('deletes the item when the stored version is the one sent', async () => {
    await enqueue(db, 'u1', item());
    await markSending(db, 'u1', 10, 1);
    expect(await remove(db, 'u1', 10, 1, 1)).toBe(true);
    expect(await rows('u1')).toEqual([]);
  });

  it('keeps the item pending with attempts 0 when a newer version was enqueued during the send', async () => {
    await enqueue(db, 'u1', item('{"actual_weight":"40"}'));
    await markSending(db, 'u1', 10, 1);
    await enqueue(db, 'u1', item('{"actual_weight":"45"}', 1, 2000));
    expect(await remove(db, 'u1', 10, 1, 1)).toBe(false);
    expect((await rows('u1'))[0]).toMatchObject({
      status: 'pending',
      sent_version: null,
      attempts: 0,
      version: 2,
      payload: '{"actual_weight":"45"}',
    });
    expect((await nextDue(db, 'u1', 2000))?.version).toBe(2);
  });

  it('resets the attempts of the newer version even after earlier failures', async () => {
    await enqueue(db, 'u1', item());
    await markSending(db, 'u1', 10, 1);
    await markRetry(db, 'u1', 10, 1, 3, 90_000);
    await markSending(db, 'u1', 10, 1);
    await enqueue(db, 'u1', item('{"actual_weight":"46"}', 1, 2000));
    await remove(db, 'u1', 10, 1, 1);
    expect((await rows('u1'))[0]).toMatchObject({ status: 'pending', attempts: 0, next_attempt_at: 0 });
  });

  it('does not delete or change the item of another user', async () => {
    await enqueue(db, 'u1', item());
    await enqueue(db, 'u2', item());
    await markSending(db, 'u2', 10, 1);
    expect(await remove(db, 'u1', 10, 1, 1)).toBe(true);
    expect((await rows('u2'))[0]).toMatchObject({ status: 'sending', version: 1 });
  });

  it('does nothing when the item does not exist', async () => {
    expect(await remove(db, 'u1', 10, 1, 1)).toBe(false);
    expect(await rows('u1')).toEqual([]);
  });
});

describe('resetSendingToPending / countUnsent (TRAIN-34, TRAIN-39)', () => {
  it('turns sending into pending, leaving pending and attention as they are', async () => {
    await enqueue(db, 'u1', item('{}', 1));
    await enqueue(db, 'u1', item('{}', 2));
    await enqueue(db, 'u1', item('{}', 3));
    await markSending(db, 'u1', 10, 1);
    await markSending(db, 'u1', 10, 3);
    await markAttention(db, 'u1', 10, 3, 400);
    await resetSendingToPending(db, 'u1');
    const stored = await rows('u1');
    expect(stored.map((row) => row.status)).toEqual(['pending', 'pending', 'attention']);
    expect(stored[0].sent_version).toBeNull();
    expect((await nextDue(db, 'u1', 0))?.exercise_id).toBe(1);
  });

  it('does not touch the sending item of another user', async () => {
    await enqueue(db, 'u1', item());
    await enqueue(db, 'u2', item());
    await markSending(db, 'u2', 10, 1);
    await resetSendingToPending(db, 'u1');
    expect((await rows('u2'))[0].status).toBe('sending');
  });

  it('counts pending, sending and attention items of the user only', async () => {
    await enqueue(db, 'u1', item('{}', 1));
    await enqueue(db, 'u1', item('{}', 2));
    await enqueue(db, 'u1', item('{}', 3));
    await enqueue(db, 'u2', item('{}', 1));
    await markSending(db, 'u1', 10, 2);
    await markSending(db, 'u1', 10, 3);
    await markAttention(db, 'u1', 10, 3, 400);
    expect(await countUnsent(db, 'u1')).toBe(3);
    expect(await countUnsent(db, 'u2')).toBe(1);
    expect(await countUnsent(db, 'u3')).toBe(0);
  });
});

describe('getOutboxItem (TRAIN-18)', () => {
  it('returns the item of the user or null', async () => {
    await enqueue(db, 'u1', item());
    expect((await getOutboxItem(db, 'u1', 10, 1))?.payload).toBe('{"actual_weight":"40"}');
    expect(await getOutboxItem(db, 'u2', 10, 1)).toBeNull();
  });
});

describe('nextWakeAt (TRAIN-28)', () => {
  it('is the earliest due time among the pending items of the user only', async () => {
    await enqueue(db, 'u1', item('{}', 1, 1000));
    await enqueue(db, 'u1', item('{}', 2, 1000));
    await enqueue(db, 'u1', item('{}', 3, 1000));
    await enqueue(db, 'u2', item('{}', 1, 1000));
    await markSending(db, 'u1', 10, 1);
    await markRetry(db, 'u1', 10, 1, 1, 9000);
    await markSending(db, 'u1', 10, 2);
    await markRetry(db, 'u1', 10, 2, 1, 6000);
    await markSending(db, 'u1', 10, 3);
    await markAttention(db, 'u1', 10, 3, 422);
    await markSending(db, 'u2', 10, 1);
    await markRetry(db, 'u2', 10, 1, 1, 100);
    expect(await nextWakeAt(db, 'u1')).toBe(6000);
  });

  it('is null when nothing is pending (empty, sending or attention only)', async () => {
    expect(await nextWakeAt(db, 'u1')).toBeNull();
    await enqueue(db, 'u1', item('{}', 1, 1000));
    await markSending(db, 'u1', 10, 1);
    expect(await nextWakeAt(db, 'u1')).toBeNull();
    await markAttention(db, 'u1', 10, 1, 400);
    expect(await nextWakeAt(db, 'u1')).toBeNull();
  });
});

describe('wakePending (TRAIN-28, TRAIN-40)', () => {
  it('makes only the waiting pending items of the user due now, keeping attempts', async () => {
    await enqueue(db, 'u1', item('{}', 1, 1000));
    await enqueue(db, 'u1', item('{}', 2, 1000));
    await enqueue(db, 'u1', item('{}', 3, 1000));
    await enqueue(db, 'u1', item('{}', 4, 1000));
    await enqueue(db, 'u2', item('{}', 1, 1000));
    await markSending(db, 'u1', 10, 1);
    await markRetry(db, 'u1', 10, 1, 3, 90_000);
    await markSending(db, 'u1', 10, 2);
    await markAttention(db, 'u1', 10, 2, 422);
    await markSending(db, 'u1', 10, 3);
    await markSending(db, 'u2', 10, 1);
    await markRetry(db, 'u2', 10, 1, 1, 90_000);
    await wakePending(db, 'u1', 5000);
    const byExercise = async (userId: string, exerciseId: number) => (await getOutboxItem(db, userId, 10, exerciseId))!;
    expect(await byExercise('u1', 1)).toMatchObject({ status: 'pending', attempts: 3, next_attempt_at: 5000 });
    expect(await byExercise('u1', 2)).toMatchObject({ status: 'attention' });
    expect(await byExercise('u1', 3)).toMatchObject({ status: 'sending' });
    expect(await byExercise('u1', 4)).toMatchObject({ status: 'pending', next_attempt_at: 1000 });
    expect(await byExercise('u2', 1)).toMatchObject({ next_attempt_at: 90_000 });
  });
});

describe('listBySchedule (TRAIN-18, TRAIN-27)', () => {
  it('returns the items of one training of the user, ordered by exercise', async () => {
    await enqueue(db, 'u1', item('{}', 3, 1000));
    await enqueue(db, 'u1', item('{}', 1, 1000));
    await markSending(db, 'u1', 10, 1);
    await enqueue(db, 'u1', item('{}', 2, 1000, 11));

    const list = await listBySchedule(db, 'u1', 10);

    expect(list.map((row) => [row.schedule_id, row.exercise_id, row.status])).toEqual([
      [10, 1, 'sending'],
      [10, 3, 'pending'],
    ]);
  });

  it('never returns the items of another user', async () => {
    await enqueue(db, 'u2', item('{}', 1, 1000));

    expect(await listBySchedule(db, 'u1', 10)).toEqual([]);
  });
});
