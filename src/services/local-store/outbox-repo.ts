import type { LocalDb, OutboxRow } from '@/services/local-store/local-db';

/** What the caller enqueues; the owner comes from `userId`, the version from the repository. */
export interface OutboxItem {
  schedule_id: number;
  exercise_id: number;
  /** JSON body of the POST (TRAIN-13). */
  payload: string;
  /** Clock reading in ms epoch (the repository never reads the clock itself). */
  now: number;
}

/**
 * Upserts the item for `(userId, schedule_id, exercise_id)` and returns its new `version`
 * (TRAIN-24). A newer conclusion replaces the payload and bumps `version`. A row being sent
 * stays `sending` with its `sent_version`, so the in-flight request is never doubled and its
 * answer is compared with `version` later (TRAIN-33); any other row goes back to a fresh
 * `pending` (also an `attention` one: the student changed it and concluded again).
 */
export async function enqueue(db: LocalDb, userId: string, item: OutboxItem): Promise<number> {
  await db.run(
    `INSERT INTO outbox (user_id, schedule_id, exercise_id, payload, version, status,
       sent_version, attempts, next_attempt_at, last_status, enqueued_at)
     VALUES (?, ?, ?, ?, 1, 'pending', NULL, 0, ?, NULL, ?)
     ON CONFLICT (user_id, schedule_id, exercise_id) DO UPDATE SET
       payload = excluded.payload,
       version = outbox.version + 1,
       status = CASE WHEN outbox.status = 'sending' THEN 'sending' ELSE 'pending' END,
       sent_version = CASE WHEN outbox.status = 'sending' THEN outbox.sent_version ELSE NULL END,
       attempts = CASE WHEN outbox.status = 'sending' THEN outbox.attempts ELSE 0 END,
       next_attempt_at = CASE WHEN outbox.status = 'sending' THEN outbox.next_attempt_at ELSE excluded.next_attempt_at END,
       last_status = CASE WHEN outbox.status = 'sending' THEN outbox.last_status ELSE NULL END`,
    [userId, item.schedule_id, item.exercise_id, item.payload, item.now, item.now],
  );
  const row = await getOutboxItem(db, userId, item.schedule_id, item.exercise_id);
  return row?.version ?? 1;
}

export function getOutboxItem(
  db: LocalDb,
  userId: string,
  scheduleId: number,
  exerciseId: number,
): Promise<OutboxRow | null> {
  return db.first<OutboxRow>('SELECT * FROM outbox WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?', [
    userId,
    scheduleId,
    exerciseId,
  ]);
}

/** Every queue item of one training for `userId`, to derive the state of each exercise (TRAIN-27). */
export function listBySchedule(db: LocalDb, userId: string, scheduleId: number): Promise<OutboxRow[]> {
  return db.all<OutboxRow>('SELECT * FROM outbox WHERE user_id = ? AND schedule_id = ? ORDER BY exercise_id', [
    userId,
    scheduleId,
  ]);
}

/** The oldest `pending` item already due; never `sending` or `attention` (TRAIN-28, TRAIN-29). */
export function nextDue(db: LocalDb, userId: string, now: number): Promise<OutboxRow | null> {
  return db.first<OutboxRow>(
    `SELECT * FROM outbox
     WHERE user_id = ? AND status = 'pending' AND next_attempt_at <= ?
     ORDER BY enqueued_at, schedule_id, exercise_id
     LIMIT 1`,
    [userId, now],
  );
}

/** Marks a `pending` item as in flight with the version being sent. */
export async function markSending(db: LocalDb, userId: string, scheduleId: number, exerciseId: number): Promise<void> {
  await db.run(
    `UPDATE outbox SET status = 'sending', sent_version = version
     WHERE user_id = ? AND schedule_id = ? AND exercise_id = ? AND status = 'pending'`,
    [userId, scheduleId, exerciseId],
  );
}

/** Failed send that is worth repeating: back to `pending`, due at `nextAttemptAt` (TRAIN-28). */
export async function markRetry(
  db: LocalDb,
  userId: string,
  scheduleId: number,
  exerciseId: number,
  attempts: number,
  nextAttemptAt: number,
): Promise<void> {
  await db.run(
    `UPDATE outbox SET status = 'pending', sent_version = NULL, attempts = ?, next_attempt_at = ?
     WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?`,
    [attempts, nextAttemptAt, userId, scheduleId, exerciseId],
  );
}

/** Definitive failure: out of the automatic queue until the student retries (TRAIN-29). */
export async function markAttention(
  db: LocalDb,
  userId: string,
  scheduleId: number,
  exerciseId: number,
  httpStatus: number,
): Promise<void> {
  await db.run(
    `UPDATE outbox SET status = 'attention', sent_version = NULL, last_status = ?
     WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?`,
    [httpStatus, userId, scheduleId, exerciseId],
  );
}

/** "Tentar de novo": back to `pending`, due now, with the attempts counter reset (TRAIN-30). */
export async function requeue(db: LocalDb, userId: string, scheduleId: number, exerciseId: number): Promise<void> {
  await db.run(
    `UPDATE outbox SET status = 'pending', sent_version = NULL, attempts = 0, next_attempt_at = 0, last_status = NULL
     WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?`,
    [userId, scheduleId, exerciseId],
  );
}

/**
 * Server confirmed `version`. Deletes the item only when that is still the stored version;
 * when a newer conclusion arrived meanwhile the item returns to `pending` with `attempts = 0`
 * so the newer state is sent next (TRAIN-33). Returns true when the item was deleted.
 */
export async function remove(
  db: LocalDb,
  userId: string,
  scheduleId: number,
  exerciseId: number,
  version: number,
): Promise<boolean> {
  const deleted = await db.run(
    'DELETE FROM outbox WHERE user_id = ? AND schedule_id = ? AND exercise_id = ? AND version = ?',
    [userId, scheduleId, exerciseId, version],
  );
  if (deleted.changes > 0) return true;
  await db.run(
    `UPDATE outbox SET status = 'pending', sent_version = NULL, attempts = 0, next_attempt_at = 0
     WHERE user_id = ? AND schedule_id = ? AND exercise_id = ? AND version > ?`,
    [userId, scheduleId, exerciseId, version],
  );
  return false;
}

/** Takes the item of one exercise out of the queue whatever its version (the exercise was unmarked). */
export async function discardItem(db: LocalDb, userId: string, scheduleId: number, exerciseId: number): Promise<void> {
  await db.run('DELETE FROM outbox WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?', [userId, scheduleId, exerciseId]);
}

/** Items of the user not yet confirmed: pending, sending and attention (TRAIN-39). */
export async function countUnsent(db: LocalDb, userId: string): Promise<number> {
  const row = await db.first<{ total: number }>('SELECT COUNT(*) AS total FROM outbox WHERE user_id = ?', [userId]);
  return row?.total ?? 0;
}

/** App start: an item left `sending` by a closed app is simply pending again (TRAIN-34). */
export async function resetSendingToPending(db: LocalDb, userId: string): Promise<void> {
  await db.run(
    `UPDATE outbox SET status = 'pending', sent_version = NULL, next_attempt_at = 0
     WHERE user_id = ? AND status = 'sending'`,
    [userId],
  );
}

/** When the earliest `pending` item of the user becomes due (ms epoch); null with nothing pending. */
export async function nextWakeAt(db: LocalDb, userId: string): Promise<number | null> {
  const row = await db.first<{ at: number | null }>(
    "SELECT MIN(next_attempt_at) AS at FROM outbox WHERE user_id = ? AND status = 'pending'",
    [userId],
  );
  return row?.at ?? null;
}

/** Makes every waiting `pending` item due at `now` (connection back, "send now"); attempts are kept. */
export async function wakePending(db: LocalDb, userId: string, now: number): Promise<void> {
  await db.run(
    "UPDATE outbox SET next_attempt_at = ? WHERE user_id = ? AND status = 'pending' AND next_attempt_at > ?",
    [now, userId, now],
  );
}
