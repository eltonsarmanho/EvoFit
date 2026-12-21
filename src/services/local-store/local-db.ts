/**
 * Port of the on-device SQL database (design: LocalDb). Repositories depend on this
 * interface only; `expo-sqlite` is bound in `expo-sqlite-db.ts` and tests bind real SQLite
 * (sql.js) behind it. SQL parameters are always bound values, never concatenated text.
 */
export type SqlParam = string | number | null;

export interface LocalDb {
  run(sql: string, params?: SqlParam[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlParam[]): Promise<T | null>;
  /** Runs `task` atomically: commits when it resolves, rolls everything back when it rejects. */
  transaction<T>(task: (tx: LocalDb) => Promise<T>): Promise<T>;
}

export type OutboxStatus = 'pending' | 'sending' | 'attention';

/** Row of `drafts`; `loads` and `checked` hold JSON arrays as text. */
export interface DraftRow {
  user_id: string;
  schedule_id: number;
  exercise_id: number;
  workout_date: string;
  loads: string;
  checked: string;
  concluded_version: number;
  saved_version: number;
  dirty: number;
  updated_at: number;
  tried: number;
  /** Null when not skipped, empty when skipped without a reason. */
  skip_reason?: string | null;
}

/** Row of `outbox`; `payload` holds the JSON body of the POST. */
export interface OutboxRow {
  user_id: string;
  schedule_id: number;
  exercise_id: number;
  payload: string;
  version: number;
  status: OutboxStatus;
  sent_version: number | null;
  attempts: number;
  next_attempt_at: number;
  last_status: number | null;
  enqueued_at: number;
}

/** Row of `response_cache`; `body` holds already validated JSON. */
export interface CachedResponseRow {
  user_id: string;
  key: string;
  body: string;
  fetched_at: number;
}
