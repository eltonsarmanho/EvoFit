import type { LocalDb, SqlParam } from '@/services/local-store/local-db';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

/** Fake `expo-sqlite` connection (the five methods the adapter uses) delegating to real SQLite (sql.js). */
function fakeNative(db: LocalDb) {
  return {
    runAsync: (sql: string, params: SqlParam[]) => db.run(sql, params).then(({ changes }) => ({ changes, lastInsertRowId: 0 })),
    getAllAsync: (sql: string, params: SqlParam[]) => db.all(sql, params),
    getFirstAsync: (sql: string, params: SqlParam[]) => db.first(sql, params),
    execAsync: (sql: string) => db.run(sql).then(() => undefined),
    withExclusiveTransactionAsync: (task: (txn: unknown) => Promise<void>) =>
      db.transaction(async (tx) => {
        await task(fakeNative(tx));
      }),
  };
}

let mockOpenDatabase: jest.Mock;
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: (...args: unknown[]) => mockOpenDatabase(...args),
}));

let backing: TestDb;
let execCalls: string[];

beforeEach(async () => {
  jest.resetModules();
  backing = await createSqliteDb();
  execCalls = [];
  mockOpenDatabase = jest.fn(async () => {
    const native = fakeNative(backing);
    const exec = native.execAsync;
    native.execAsync = (sql: string) => {
      execCalls.push(sql);
      return exec(sql);
    };
    return native;
  });
});
afterEach(() => backing.close());

function load() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@/services/local-store/expo-sqlite-db') as typeof import('@/services/local-store/expo-sqlite-db');
}

async function adapters(): Promise<[string, LocalDb, () => void][]> {
  const { createExpoSqliteDb } = load();
  const reference = await createSqliteDb();
  const viaExpo = await createSqliteDb();
  return [
    ['sql.js test adapter', reference, () => reference.close()],
    ['ExpoSqliteDb', createExpoSqliteDb(fakeNative(viaExpo) as never), () => viaExpo.close()],
  ];
}

describe('ExpoSqliteDb contract (same results as the test adapter) (TRAIN-16)', () => {
  it('run, all, first and transaction give identical results on both adapters', async () => {
    const results: unknown[][] = [];
    for (const [, db, close] of await adapters()) {
      await db.run('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT NOT NULL)');
      const out: unknown[] = [];
      out.push(await db.run('INSERT INTO t (id, name) VALUES (?, ?), (?, ?)', [1, 'a', 2, 'b']));
      out.push(await db.all('SELECT * FROM t ORDER BY id'));
      out.push(await db.first('SELECT name FROM t WHERE id = ?', [2]));
      out.push(await db.first('SELECT name FROM t WHERE id = ?', [9]));
      out.push(
        await db.transaction(async (tx) => {
          await tx.run('UPDATE t SET name = ? WHERE id = ?', ['z', 1]);
          return tx.first('SELECT name FROM t WHERE id = 1');
        }),
      );
      out.push(await db.all('SELECT * FROM t ORDER BY id'));
      results.push(out);
      close();
    }
    expect(results[1]).toEqual(results[0]);
    expect(results[0]).toEqual([
      { changes: 2 },
      [
        { id: 1, name: 'a' },
        { id: 2, name: 'b' },
      ],
      { name: 'b' },
      null,
      { name: 'z' },
      [
        { id: 1, name: 'z' },
        { id: 2, name: 'b' },
      ],
    ]);
  });

  it('a failed write inside transaction undoes everything and propagates the error', async () => {
    for (const [, db, close] of await adapters()) {
      await db.run('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT NOT NULL)');
      await db.run("INSERT INTO t (id, name) VALUES (1, 'keep')");
      await expect(
        db.transaction(async (tx) => {
          await tx.run("INSERT INTO t (id, name) VALUES (2, 'lost')");
          await tx.run('INSERT INTO t (id, name) VALUES (3, NULL)');
        }),
      ).rejects.toThrow(/NOT NULL/i);
      expect(await db.all('SELECT id FROM t')).toEqual([{ id: 1 }]);
      close();
    }
  });
});

describe('openLocalDb (TRAIN-16, TRAIN-19)', () => {
  it('opens evofit.db, enables WAL and runs the migration', async () => {
    const { openLocalDb } = load();
    const db = await openLocalDb();
    expect(mockOpenDatabase).toHaveBeenCalledTimes(1);
    expect(mockOpenDatabase.mock.calls[0][0]).toBe('evofit.db');
    expect(execCalls).toEqual(['PRAGMA journal_mode = WAL']);
    expect(await db.first('PRAGMA user_version')).toEqual({ user_version: 1 });
    const names = (await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")).map(
      (row) => row.name,
    );
    expect(names).toEqual(['drafts', 'outbox', 'response_cache']);
  });

  it('returns the same instance on later calls, opening the file once', async () => {
    const { openLocalDb } = load();
    const [first, second] = await Promise.all([openLocalDb(), openLocalDb()]);
    const third = await openLocalDb();
    expect(second).toBe(first);
    expect(third).toBe(first);
    expect(mockOpenDatabase).toHaveBeenCalledTimes(1);
  });

  it('a failed open is not memoized: the next call tries again', async () => {
    const { openLocalDb } = load();
    mockOpenDatabase.mockRejectedValueOnce(new Error('disk full'));
    await expect(openLocalDb()).rejects.toThrow('disk full');
    await expect(openLocalDb()).resolves.toBeDefined();
    expect(mockOpenDatabase).toHaveBeenCalledTimes(2);
  });
});
