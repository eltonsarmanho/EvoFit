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
