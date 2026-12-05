import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { LocalDb, SqlParam } from '@/services/local-store/local-db';
import { migrate } from '@/services/local-store/migrations';

const DATABASE_NAME = 'evofit.db';

/** `LocalDb` over an `expo-sqlite` connection (or the connection of an exclusive transaction). */
export function createExpoSqliteDb(native: SQLiteDatabase): LocalDb {
  const db: LocalDb = {
    async run(sql, params: SqlParam[] = []) {
      const { changes } = await native.runAsync(sql, params);
      return { changes };
    },
    all: <T>(sql: string, params: SqlParam[] = []) => native.getAllAsync<T>(sql, params),
    first: <T>(sql: string, params: SqlParam[] = []) => native.getFirstAsync<T>(sql, params),
    async transaction<T>(task: (tx: LocalDb) => Promise<T>): Promise<T> {
      let result: T;
      let finished = false;
      await native.withExclusiveTransactionAsync(async (txn) => {
        result = await task(createTransactionDb(txn));
        finished = true;
      });
      if (!finished) throw new Error('transaction did not run');
      return result!;
    },
  };
  return db;
}

function createTransactionDb(txn: SQLiteDatabase): LocalDb {
  return {
    ...createExpoSqliteDb(txn),
    transaction: () => Promise.reject(new Error('nested transactions are not supported')),
  };
}

let opening: Promise<LocalDb> | null = null;

/** Opens `evofit.db` once (WAL, migrated); later calls share the same instance. */
export function openLocalDb(): Promise<LocalDb> {
  opening ??= (async () => {
    const native = await openDatabaseAsync(DATABASE_NAME);
    await native.execAsync('PRAGMA journal_mode = WAL');
    const db = createExpoSqliteDb(native);
    await migrate(db);
    return db;
  })().catch((error: unknown) => {
    opening = null; // a failed open can be retried
    throw error;
  });
  return opening;
}
