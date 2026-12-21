import type { DraftRow, LocalDb } from '@/services/local-store/local-db';

/** A draft as the caller writes it: the owner comes from `userId`, never from the row. */
export type DraftInput = Omit<DraftRow, 'user_id' | 'tried'>;

const RETENTION_DAYS = 7;

/** Drafts of one training (`schedule_id`) for `userId` only (TRAIN-17, TRAIN-18). */
export function getDrafts(db: LocalDb, userId: string, scheduleId: number): Promise<DraftRow[]> {
  return db.all<DraftRow>('SELECT * FROM drafts WHERE user_id = ? AND schedule_id = ? ORDER BY exercise_id', [
    userId,
    scheduleId,
  ]);
}

/**
 * Inserts or replaces the draft of `(userId, schedule_id, exercise_id)` (TRAIN-16).
 * `saved_version` is written on insert only: the server confirmation (`markDraftSaved`)
 * is the only thing that moves it afterwards.
 */
export async function upsertDraft(db: LocalDb, userId: string, row: DraftInput): Promise<void> {
  await db.run(
    `INSERT INTO drafts (user_id, schedule_id, exercise_id, workout_date, loads, checked,
       concluded_version, saved_version, dirty, updated_at, skip_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, schedule_id, exercise_id) DO UPDATE SET
       workout_date = excluded.workout_date,
       loads = excluded.loads,
       checked = excluded.checked,
       concluded_version = excluded.concluded_version,
       dirty = excluded.dirty,
       updated_at = excluded.updated_at,
       skip_reason = excluded.skip_reason`,
    [
      userId,
      row.schedule_id,
      row.exercise_id,
      row.workout_date,
      row.loads,
      row.checked,
      row.concluded_version,
      row.saved_version,
      row.dirty,
      row.updated_at,
      row.skip_reason ?? null,
    ],
  );
}

/** A send of this exercise is starting: from here on the server may hold its record. */
export async function markDraftTried(db: LocalDb, userId: string, scheduleId: number, exerciseId: number): Promise<void> {
  await db.run('UPDATE drafts SET tried = 1 WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?', [
    userId,
    scheduleId,
    exerciseId,
  ]);
}

/**
 * Writes the draft of an exercise that is not concluded any more, loads and checks kept (TOG-03, TOG-04). The row
 * stays so that an older copy of the day, which still tells a record, does not conclude it again.
 */
export async function putUnconcludedDraft(db: LocalDb, userId: string, row: DraftInput): Promise<void> {
  await upsertDraft(db, userId, { ...row, concluded_version: 0, saved_version: 0, dirty: 0 });
  await db.run('UPDATE drafts SET saved_version = 0, tried = 0 WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?', [
    userId,
    row.schedule_id,
    row.exercise_id,
  ]);
}

/** Deletes the draft of one exercise of `userId` ("Descartar", TRAIN-31). */
export async function deleteDraft(db: LocalDb, userId: string, scheduleId: number, exerciseId: number): Promise<void> {
  await db.run('DELETE FROM drafts WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?', [
    userId,
    scheduleId,
    exerciseId,
  ]);
}

/**
 * Records a server confirmation of `version`. `saved_version` only moves forward. `dirty` is never
 * touched: only a new conclusion (`upsertDraft`) clears it, so an edit made after the conclusion
 * stays marked as unsent when the server confirms the older state (TRAIN-15, TRAIN-33).
 */
export async function markDraftSaved(
  db: LocalDb,
  userId: string,
  scheduleId: number,
  exerciseId: number,
  version: number,
  now = 0,
): Promise<void> {
  // `updated_at` moves too: a read of the day taken before the confirmation does not tell about it (TOG-09).
  await db.run(
    `UPDATE drafts
     SET saved_version = MAX(saved_version, ?), updated_at = MAX(updated_at, ?)
     WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?`,
    [version, now, userId, scheduleId, exerciseId],
  );
}

/**
 * Deletes confirmed drafts whose workout date is more than 7 days before `todayIso`
 * (YYYY-MM-DD). Never concluded drafts, drafts with a queue item (pending, sending or
 * attention) or with a newer conclusion than the confirmed one (TRAIN-23).
 */
export async function purgeConfirmedDraftsOlderThan(db: LocalDb, userId: string, todayIso: string): Promise<void> {
  await db.run(
    `DELETE FROM drafts
     WHERE user_id = ?
       AND concluded_version > 0
       AND saved_version = concluded_version
       AND workout_date < date(?, '-${RETENTION_DAYS} days')
       AND NOT EXISTS (
         SELECT 1 FROM outbox o
         WHERE o.user_id = drafts.user_id
           AND o.schedule_id = drafts.schedule_id
           AND o.exercise_id = drafts.exercise_id
       )`,
    [userId, todayIso],
  );
}

/** Distinct workout dates of `userId` with at least one concluded exercise (UNSCH-05). */
export async function concludedDraftDates(db: LocalDb, userId: string): Promise<string[]> {
  const rows = await db.all<{ workout_date: string }>(
    'SELECT DISTINCT workout_date FROM drafts WHERE user_id = ? AND concluded_version > 0',
    [userId],
  );
  return rows.map((row) => row.workout_date);
}

/**
 * How many exercises `userId` concluded, per workout date that still has records waiting to be sent (DIARY-40).
 * Once the server has them all, only its own conclusion counts (DONE-02). A refused record is not waiting.
 */
export async function concludedDraftCounts(db: LocalDb, userId: string): Promise<Map<string, number>> {
  const rows = await db.all<{ workout_date: string; total: number }>(
    `SELECT workout_date, COUNT(*) AS total FROM drafts
     WHERE user_id = ? AND concluded_version > 0
       AND schedule_id IN (SELECT schedule_id FROM outbox WHERE user_id = ? AND status <> 'attention')
     GROUP BY workout_date`,
    [userId, userId],
  );
  return new Map(rows.map((row) => [row.workout_date, row.total]));
}

/** Deletes the never concluded drafts of `userId` on `date`; concluded ones stay (UNSCH-08). */
export async function deleteUnconcludedDraftsOnDate(db: LocalDb, userId: string, date: string): Promise<void> {
  await db.run('DELETE FROM drafts WHERE user_id = ? AND workout_date = ? AND concluded_version = 0', [userId, date]);
}
