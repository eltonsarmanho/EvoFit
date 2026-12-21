import type { LocalDb } from '@/services/local-store/local-db';

const SCHEMA_VERSION = 3;

/** One statement per entry: `LocalDb.run` executes a single statement. */
const V1_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS drafts (
    user_id           TEXT    NOT NULL,
    schedule_id       INTEGER NOT NULL,
    exercise_id       INTEGER NOT NULL,
    workout_date      TEXT    NOT NULL,
    loads             TEXT    NOT NULL,
    checked           TEXT    NOT NULL,
    concluded_version INTEGER NOT NULL DEFAULT 0,
    saved_version     INTEGER NOT NULL DEFAULT 0,
    dirty             INTEGER NOT NULL DEFAULT 0,
    updated_at        INTEGER NOT NULL,
    PRIMARY KEY (user_id, schedule_id, exercise_id)
  )`,
  `CREATE TABLE IF NOT EXISTS outbox (
    user_id         TEXT    NOT NULL,
    schedule_id     INTEGER NOT NULL,
    exercise_id     INTEGER NOT NULL,
    payload         TEXT    NOT NULL,
    version         INTEGER NOT NULL,
    status          TEXT    NOT NULL CHECK (status IN ('pending','sending','attention')),
    sent_version    INTEGER,
    attempts        INTEGER NOT NULL DEFAULT 0,
    next_attempt_at INTEGER NOT NULL,
    last_status     INTEGER,
    enqueued_at     INTEGER NOT NULL,
    PRIMARY KEY (user_id, schedule_id, exercise_id)
  )`,
  `CREATE TABLE IF NOT EXISTS response_cache (
    user_id    TEXT    NOT NULL,
    key        TEXT    NOT NULL,
    body       TEXT    NOT NULL,
    fetched_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, key)
  )`,
];

/** `tried`: a send of this exercise started, so the server may hold it. Concluded drafts of before count as tried. */
const V2_STATEMENTS = [
  'ALTER TABLE drafts ADD COLUMN tried INTEGER NOT NULL DEFAULT 0',
  'UPDATE drafts SET tried = 1 WHERE concluded_version > 0',
];

/** `skip_reason`: null is not skipped, empty is skipped without a reason. */
const V3_STATEMENTS = ['ALTER TABLE drafts ADD COLUMN skip_reason TEXT'];

/** Brings the database to the current schema; running it again changes nothing. */
export async function migrate(db: LocalDb): Promise<void> {
  const current = await db.first<{ user_version: number }>('PRAGMA user_version');
  const version = current?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) return;
  await db.transaction(async (tx) => {
    const pending = [...(version < 1 ? V1_STATEMENTS : []), ...(version < 2 ? V2_STATEMENTS : []), ...V3_STATEMENTS];
    for (const statement of pending) await tx.run(statement);
    await tx.run(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}
