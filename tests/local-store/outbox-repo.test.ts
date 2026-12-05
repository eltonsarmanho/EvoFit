import type { OutboxRow } from '@/services/local-store/local-db';
import { migrate } from '@/services/local-store/migrations';
import { enqueue, getOutboxItem } from '@/services/local-store/outbox-repo';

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

describe('getOutboxItem (TRAIN-18)', () => {
  it('returns the item of the user or null', async () => {
    await enqueue(db, 'u1', item());
    expect((await getOutboxItem(db, 'u1', 10, 1))?.payload).toBe('{"actual_weight":"40"}');
    expect(await getOutboxItem(db, 'u2', 10, 1)).toBeNull();
  });
});
