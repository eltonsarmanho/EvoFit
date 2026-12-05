import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';
import { putResponse } from '@/services/local-store/response-cache-repo';
import { eraseResponseCache, eraseUser, purgeOtherUsers } from '@/services/local-store/user-data';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let db: TestDb;
beforeEach(async () => {
  db = await createSqliteDb();
  await migrate(db);
  for (const userId of ['u1', 'u2', 'u3']) {
    await upsertDraft(db, userId, {
      schedule_id: 10,
      exercise_id: 1,
      workout_date: '2026-12-04',
      loads: '["40"]',
      checked: '[true]',
      concluded_version: 1,
      saved_version: 0,
      dirty: 0,
      updated_at: 1,
    });
    await enqueue(db, userId, { schedule_id: 10, exercise_id: 1, payload: '{}', now: 1 });
    await putResponse(db, userId, 'cycle-trainings', [], 1);
  }
});
afterEach(() => db.close());

async function owners(table: 'drafts' | 'outbox' | 'response_cache'): Promise<string[]> {
  const rows = await db.all<{ user_id: string }>(`SELECT user_id FROM ${table} ORDER BY user_id`);
  return rows.map((row) => row.user_id);
}

describe('eraseUser (TRAIN-42, TRAIN-43)', () => {
  it('deletes drafts, queue and stored responses of the user and keeps the others', async () => {
    await eraseUser(db, 'u1');
    expect(await owners('drafts')).toEqual(['u2', 'u3']);
    expect(await owners('outbox')).toEqual(['u2', 'u3']);
    expect(await owners('response_cache')).toEqual(['u2', 'u3']);
  });

  it('is a no-op for a user with no data', async () => {
    await eraseUser(db, 'nobody');
    expect(await owners('drafts')).toEqual(['u1', 'u2', 'u3']);
  });
});

describe('purgeOtherUsers (TRAIN-36)', () => {
  it('deletes everything that is not the kept user in the three tables', async () => {
    await purgeOtherUsers(db, 'u2');
    expect(await owners('drafts')).toEqual(['u2']);
    expect(await owners('outbox')).toEqual(['u2']);
    expect(await owners('response_cache')).toEqual(['u2']);
  });
});

describe('eraseResponseCache (TRAIN-43)', () => {
  it('deletes only the stored responses of the user', async () => {
    await eraseResponseCache(db, 'u1');
    expect(await owners('response_cache')).toEqual(['u2', 'u3']);
    expect(await owners('drafts')).toEqual(['u1', 'u2', 'u3']);
    expect(await owners('outbox')).toEqual(['u1', 'u2', 'u3']);
  });
});

describe('transactions (TRAIN-36, TRAIN-42)', () => {
  // Forces the last DELETE of each operation to fail, after the earlier tables were already emptied.
  async function failOnResponseCacheDelete(): Promise<void> {
    await db.run(
      "CREATE TRIGGER block_delete BEFORE DELETE ON response_cache BEGIN SELECT RAISE(ABORT, 'forced failure'); END",
    );
  }

  it('eraseUser undoes everything when a later delete fails', async () => {
    await failOnResponseCacheDelete();
    await expect(eraseUser(db, 'u1')).rejects.toThrow('forced failure');
    expect(await owners('drafts')).toEqual(['u1', 'u2', 'u3']);
    expect(await owners('outbox')).toEqual(['u1', 'u2', 'u3']);
    expect(await owners('response_cache')).toEqual(['u1', 'u2', 'u3']);
  });

  it('purgeOtherUsers undoes everything when a later delete fails', async () => {
    await failOnResponseCacheDelete();
    await expect(purgeOtherUsers(db, 'u2')).rejects.toThrow('forced failure');
    expect(await owners('drafts')).toEqual(['u1', 'u2', 'u3']);
    expect(await owners('outbox')).toEqual(['u1', 'u2', 'u3']);
  });

  it('eraseResponseCache propagates the failure and keeps the responses', async () => {
    await failOnResponseCacheDelete();
    await expect(eraseResponseCache(db, 'u1')).rejects.toThrow('forced failure');
    expect(await owners('response_cache')).toEqual(['u1', 'u2', 'u3']);
  });
});
