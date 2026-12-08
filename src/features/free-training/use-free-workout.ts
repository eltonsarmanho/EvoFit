import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { useSession } from '@/features/auth/session';
import { SCHEDULE_DRAFTS_KEY } from '@/features/diary/use-day-detail';
import { FREE_ITEM_ID, parseRecord, shownRecord } from '@/features/free-training/domain';
import type { ExerciseStatus } from '@/features/training/domain/exercise-status';
import { getLocalDb, getOutbox } from '@/features/training/outbox';
import { trainingKeys } from '@/features/training/queries';
import { LOCAL_CONCLUDED_KEY } from '@/features/training/use-local-concluded-dates';
import type { FreeRecord } from '@/services/endpoints/diary';
import { deleteDraft, getDrafts, upsertDraft } from '@/services/local-store/drafts-repo';
import { enqueue, getOutboxItem, remove, requeue } from '@/services/local-store/outbox-repo';

export type FreeDay = { scheduleId: number; record: FreeRecord | null; readAt: number };

/** What this device holds for the schedule: the last record typed and its place in the queue. */
async function readLocal(userId: string, scheduleId: number) {
  const db = getLocalDb();
  const draft = (await getDrafts(db, userId, scheduleId)).find((row) => row.exercise_id === FREE_ITEM_ID);
  const queued = await getOutboxItem(db, userId, scheduleId, FREE_ITEM_ID);
  return {
    record: parseRecord(draft?.loads),
    updatedAt: draft?.updated_at ?? 0,
    waiting: queued !== null,
    outbox: queued?.status ?? null,
  };
}

/**
 * The record of one free workout. It waits in the same drafts and queue as the exercises, so it is sent when
 * there is internet, counts as concluded on the device and warns before signing out (FREE-10, FREE-19).
 */
export function useFreeWorkout(date: string, day: FreeDay) {
  const client = useQueryClient();
  const userId = useSession((state) => (state.session ? String(state.session.user.id) : null));
  const { scheduleId, readAt } = day;

  const query = useQuery({
    queryKey: ['free-record', userId, scheduleId],
    queryFn: () => readLocal(userId as string, scheduleId),
    enabled: userId !== null,
    networkMode: 'always',
    gcTime: 0,
  });

  const reload = useCallback(async () => {
    await client.invalidateQueries({ queryKey: ['free-record', userId, scheduleId] });
    await client.invalidateQueries({ queryKey: LOCAL_CONCLUDED_KEY });
    await client.invalidateQueries({ queryKey: SCHEDULE_DRAFTS_KEY });
  }, [client, userId, scheduleId]);

  useEffect(() => getOutbox().subscribe(() => void reload()), [reload]);

  const local = query.data;
  const record = local ? shownRecord(day.record, readAt, local) : day.record;
  const status: ExerciseStatus = local?.outbox ?? (record ? 'saved' : 'not_done');

  // The server's conclusion of the date takes over once it has the record.
  useEffect(() => {
    if (status === 'saved') void client.invalidateQueries({ queryKey: trainingKeys.cycleTrainings });
  }, [client, status]);

  async function save(next: FreeRecord): Promise<boolean> {
    if (userId === null) return false;
    try {
      await getLocalDb().transaction(async (tx) => {
        const now = Date.now();
        const payload = { ...next, schedule_id: scheduleId, exercise_id: FREE_ITEM_ID };
        const version = await enqueue(tx, userId, {
          schedule_id: scheduleId,
          exercise_id: FREE_ITEM_ID,
          payload: JSON.stringify(payload),
          now,
        });
        // The queue counts from 1 again after a send: the old confirmation must not cover the new values.
        await deleteDraft(tx, userId, scheduleId, FREE_ITEM_ID);
        await upsertDraft(tx, userId, {
          schedule_id: scheduleId,
          exercise_id: FREE_ITEM_ID,
          workout_date: date,
          loads: JSON.stringify(next),
          checked: '[]',
          concluded_version: version,
          saved_version: 0,
          dirty: 0,
          updated_at: now,
        });
      });
    } catch {
      return false;
    }
    // Sending does not wait for the screen to read again.
    getOutbox().kick();
    await reload();
    return true;
  }

  async function retry(): Promise<void> {
    if (userId === null) return;
    await requeue(getLocalDb(), userId, scheduleId, FREE_ITEM_ID);
    await reload();
    getOutbox().kick();
  }

  /** Drops a refused record from the device. What the server holds stays. */
  async function discard(): Promise<void> {
    if (userId === null) return;
    await getLocalDb().transaction(async (tx) => {
      const queued = await getOutboxItem(tx, userId, scheduleId, FREE_ITEM_ID);
      if (queued?.status !== 'attention') return;
      await remove(tx, userId, scheduleId, FREE_ITEM_ID, queued.version);
      await deleteDraft(tx, userId, scheduleId, FREE_ITEM_ID);
    });
    await reload();
    // The day may have been read before the first send: ask the server what it holds.
    await client.invalidateQueries({ queryKey: trainingKeys.exercises(date) });
  }

  return { ready: local !== undefined || query.isError, record, status, save, retry, discard };
}
