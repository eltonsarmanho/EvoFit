import type { LocalDb, SqlParam } from '@/services/local-store/local-db';

/** The slice of sql.js used here (the package ships no typings; this keeps the dev dependency to one). */
interface SqlJsStatement {
  bind(params: SqlParam[]): boolean;
  step(): boolean;
  getAsObject(): Record<string, unknown>;
  free(): boolean;
}
interface SqlJsDatabase {
  run(sql: string, params?: SqlParam[]): void;
  prepare(sql: string): SqlJsStatement;
  getRowsModified(): number;
  close(): void;
}
interface SqlJsStatic {
  Database: new () => SqlJsDatabase;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const initSqlJs = require('sql.js') as () => Promise<SqlJsStatic>;

let sqlJs: Promise<SqlJsStatic> | null = null;

export type TestDb = LocalDb & { close(): void };

/**
 * `LocalDb` backed by sql.js (real SQLite compiled to wasm): the SQL, constraints and
 * transactions are the engine's own. Operations are serialized like the exclusive
 * transaction of `expo-sqlite`: nothing else runs while a `transaction` is open.
 */
export async function createSqliteDb(): Promise<TestDb> {
  sqlJs ??= initSqlJs();
  const SQL = await sqlJs;
  const raw = new SQL.Database();

  let tail: Promise<unknown> = Promise.resolve();
  function exclusive<T>(job: () => Promise<T>): Promise<T> {
    const result = tail.then(job, job);
    tail = result.catch(() => undefined);
    return result;
  }

  function rows<T>(sql: string, params: SqlParam[]): T[] {
    const statement = raw.prepare(sql);
    try {
      statement.bind(params);
      const out: T[] = [];
      while (statement.step()) out.push(statement.getAsObject() as T);
      return out;
    } finally {
      statement.free();
    }
  }

  function direct(): LocalDb {
    return {
      async run(sql, params = []) {
        raw.run(sql, params);
        return { changes: raw.getRowsModified() };
      },
      async all<T>(sql: string, params: SqlParam[] = []) {
        return rows<T>(sql, params);
      },
      async first<T>(sql: string, params: SqlParam[] = []) {
        return rows<T>(sql, params)[0] ?? null;
      },
      async transaction() {
        throw new Error('nested transactions are not supported');
      },
    };
  }

  const inner = direct();

  return {
    run: (sql, params) => exclusive(() => inner.run(sql, params)),
    all: <T>(sql: string, params?: SqlParam[]) => exclusive(() => inner.all<T>(sql, params)),
    first: <T>(sql: string, params?: SqlParam[]) => exclusive(() => inner.first<T>(sql, params)),
    transaction: <T>(task: (tx: LocalDb) => Promise<T>) =>
      exclusive(async () => {
        raw.run('BEGIN');
        try {
          const value = await task(inner);
          raw.run('COMMIT');
          return value;
        } catch (error) {
          raw.run('ROLLBACK');
          throw error;
        }
      }),
    close: () => raw.close(),
  };
}
