import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let db: TestDb;
beforeEach(async () => {
  db = await createSqliteDb();
});
afterEach(() => db.close());

async function tables(): Promise<string[]> {
  const rows = await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
  return rows.map((row) => row.name);
}

async function primaryKey(table: string): Promise<string[]> {
  const rows = await db.all<{ name: string; pk: number }>(`SELECT name, pk FROM pragma_table_info('${table}')`);
  return rows
    .filter((row) => row.pk > 0)
    .sort((a, b) => a.pk - b.pk)
    .map((row) => row.name);
}

const outboxInsert =
  "INSERT INTO outbox (user_id, schedule_id, exercise_id, payload, version, status, next_attempt_at, enqueued_at) VALUES ('u1', 1, 2, '{}', 1, ?, 0, 0)";

describe('migrate (TRAIN-16, TRAIN-18)', () => {
  it('creates drafts, outbox and response_cache and sets user_version to 3', async () => {
    await migrate(db);
    expect(await tables()).toEqual(['drafts', 'outbox', 'response_cache']);
    expect(await db.first('PRAGMA user_version')).toEqual({ user_version: 3 });
  });

  it('keys drafts and outbox by (user_id, schedule_id, exercise_id) and response_cache by (user_id, key)', async () => {
    await migrate(db);
    expect(await primaryKey('drafts')).toEqual(['user_id', 'schedule_id', 'exercise_id']);
    expect(await primaryKey('outbox')).toEqual(['user_id', 'schedule_id', 'exercise_id']);
    expect(await primaryKey('response_cache')).toEqual(['user_id', 'key']);
  });

  it('stores user_id as TEXT and the ids as INTEGER', async () => {
    await migrate(db);
    const cols = await db.all<{ name: string; type: string }>("SELECT name, type FROM pragma_table_info('outbox')");
    const type = (name: string) => cols.find((c) => c.name === name)?.type;
    expect([type('user_id'), type('schedule_id'), type('exercise_id')]).toEqual(['TEXT', 'INTEGER', 'INTEGER']);
  });

  it('is idempotent: a second run neither fails nor changes the data', async () => {
    await migrate(db);
    await db.run(outboxInsert, ['pending']);
    await expect(migrate(db)).resolves.toBeUndefined();
    expect(await tables()).toEqual(['drafts', 'outbox', 'response_cache']);
    expect(await db.first('PRAGMA user_version')).toEqual({ user_version: 3 });
    expect(await db.all('SELECT * FROM outbox')).toHaveLength(1);
  });

  it.each(['pending', 'sending', 'attention'])('outbox.status accepts %s', async (status) => {
    await migrate(db);
    await expect(db.run(outboxInsert, [status])).resolves.toEqual({ changes: 1 });
  });

  it.each(['done', 'PENDING', ''])('outbox.status rejects %p', async (status) => {
    await migrate(db);
    await expect(db.run(outboxInsert, [status])).rejects.toThrow(/CHECK/i);
  });
});

describe('sql.js test adapter (real SQL)', () => {
  beforeEach(async () => {
    await db.run('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT NOT NULL)');
  });

  it('run reports changes, all returns rows and first returns the first row or null', async () => {
    expect(await db.run('INSERT INTO t (id, name) VALUES (?, ?), (?, ?)', [1, 'a', 2, 'b'])).toEqual({ changes: 2 });
    expect(await db.all('SELECT * FROM t ORDER BY id')).toEqual([
      { id: 1, name: 'a' },
      { id: 2, name: 'b' },
    ]);
    expect(await db.first('SELECT name FROM t WHERE id = ?', [2])).toEqual({ name: 'b' });
    expect(await db.first('SELECT name FROM t WHERE id = ?', [9])).toBeNull();
  });

  it('transaction commits when the task resolves and returns its value', async () => {
    const value = await db.transaction(async (tx) => {
      await tx.run('INSERT INTO t (id, name) VALUES (1, ?)', ['a']);
      return 'done';
    });
    expect(value).toBe('done');
    expect(await db.all('SELECT * FROM t')).toHaveLength(1);
  });

  it('transaction rolls everything back and rethrows when the task rejects', async () => {
    await db.run("INSERT INTO t (id, name) VALUES (1, 'keep')");
    await expect(
      db.transaction(async (tx) => {
        await tx.run("INSERT INTO t (id, name) VALUES (2, 'lost')");
        await tx.run('INSERT INTO t (id, name) VALUES (3, NULL)'); // violates NOT NULL
      }),
    ).rejects.toThrow(/NOT NULL/i);
    expect(await db.all('SELECT id FROM t')).toEqual([{ id: 1 }]);
  });

  it('a statement outside the transaction waits until it ends', async () => {
    const order: string[] = [];
    const slow = db.transaction(async (tx) => {
      await tx.run("INSERT INTO t (id, name) VALUES (1, 'a')");
      await new Promise((resolve) => setTimeout(resolve, 10));
      order.push('transaction end');
    });
    const outside = db.all('SELECT * FROM t').then((rows) => {
      order.push(`outside saw ${rows.length}`);
    });
    await Promise.all([slow, outside]);
    expect(order).toEqual(['transaction end', 'outside saw 1']);
  });
});

describe('migrate from the first schema (TOG-04)', () => {
  it('keeps the drafts and counts the concluded ones as possibly sent', async () => {
    await migrate(db);
    await db.run('ALTER TABLE drafts DROP COLUMN tried');
    await db.run('ALTER TABLE drafts DROP COLUMN skip_reason');
    await db.run('PRAGMA user_version = 1');
    await db.run(
      "INSERT INTO drafts (user_id, schedule_id, exercise_id, workout_date, loads, checked, concluded_version, updated_at) VALUES ('u1', 1, 2, '2026-12-01', '[]', '[]', 1, 0), ('u1', 1, 3, '2026-12-01', '[]', '[]', 0, 0)",
    );

    await migrate(db);

    expect(await db.all('SELECT exercise_id, tried FROM drafts ORDER BY exercise_id')).toEqual([
      { exercise_id: 2, tried: 1 },
      { exercise_id: 3, tried: 0 },
    ]);
  });
});

describe('migrate from the second schema (PART-11)', () => {
  it('adds skip_reason as null and keeps the drafts', async () => {
    await migrate(db);
    await db.run('ALTER TABLE drafts DROP COLUMN skip_reason');
    await db.run('PRAGMA user_version = 2');
    await db.run(
      "INSERT INTO drafts (user_id, schedule_id, exercise_id, workout_date, loads, checked, concluded_version, tried, updated_at) VALUES ('u1', 1, 2, '2026-12-01', '[]', '[]', 1, 0, 0)",
    );

    await migrate(db);

    expect(await db.all('SELECT exercise_id, tried, skip_reason FROM drafts')).toEqual([
      { exercise_id: 2, tried: 0, skip_reason: null },
    ]);
  });
});
