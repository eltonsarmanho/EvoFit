import type { ExecutionPayload } from '@/features/training/domain/payload';
import { markDraftSaved } from '@/services/local-store/drafts-repo';
import type { LocalDb, OutboxRow } from '@/services/local-store/local-db';
import { getOutboxItem, markRetry, markSending, nextDue, remove } from '@/services/local-store/outbox-repo';

/** Everything the engine touches from outside, injected so tests run on a fake clock and a fake send. */
export type OutboxDeps = {
  db: LocalDb;
  /** One `POST /diary/exercise-executions`; any resolution is a 2xx (TRAIN-26). */
  send(payload: ExecutionPayload): Promise<void>;
  now(): number;
  setTimer(callback: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  isOnline(): boolean;
};

export type Outbox = {
  /** Takes over the queue of `userId`; sends nothing of anyone else. */
  start(userId: string): Promise<void>;
  /** Nothing is sent after this; the rows stay in SQLite (TRAIN-37). */
  stop(): void;
  /** Wakes the loop (new item, connection back, app in the foreground). */
  kick(): void;
};

/**
 * Sends the queued conclusions one request at a time, oldest first (TRAIN-25). An item leaves
 * the queue and its exercise becomes saved only after a 2xx (TRAIN-26). One loop at a time
 * means two requests of the same key are never in flight together (TRAIN-33).
 */
export function createOutbox(deps: OutboxDeps): Outbox {
  const { db, send, now, isOnline } = deps;

  /** Bumped by every `start` and `stop`: a loop of an older generation ends at its next check. */
  let generation = 0;
  let active = false;
  let userId: string | null = null;
  let looping = false;
  let again = false;

  /** `pending` -> `sending` and the read of the claimed row in one step, so the payload and `sent_version` match. */
  function claim(user: string, due: OutboxRow): Promise<OutboxRow | null> {
    return db.transaction(async (tx) => {
      await markSending(tx, user, due.schedule_id, due.exercise_id);
      const claimed = await getOutboxItem(tx, user, due.schedule_id, due.exercise_id);
      return claimed?.status === 'sending' ? claimed : null;
    });
  }

  async function attempt(user: string, item: OutboxRow): Promise<boolean> {
    const sentVersion = item.sent_version ?? item.version;
    try {
      await send(JSON.parse(item.payload) as ExecutionPayload);
    } catch {
      await markRetry(db, user, item.schedule_id, item.exercise_id, item.attempts, item.next_attempt_at);
      return false;
    }
    await db.transaction(async (tx) => {
      await markDraftSaved(tx, user, item.schedule_id, item.exercise_id, sentVersion);
      await remove(tx, user, item.schedule_id, item.exercise_id, sentVersion);
    });
    return true;
  }

  async function drain(user: string, gen: number): Promise<void> {
    while (gen === generation && isOnline()) {
      const due = await nextDue(db, user, now());
      if (!due || gen !== generation) return;
      const claimed = await claim(user, due);
      if (!claimed) continue;
      if (gen !== generation) {
        await markRetry(db, user, claimed.schedule_id, claimed.exercise_id, claimed.attempts, claimed.next_attempt_at);
        return;
      }
      if (!(await attempt(user, claimed))) return;
    }
  }

  function run(): void {
    if (!active || userId === null) return;
    if (looping) {
      again = true;
      return;
    }
    looping = true;
    const gen = generation;
    const user = userId;
    void (async () => {
      try {
        do {
          again = false;
          await drain(user, gen);
        } while (again && gen === generation);
      } finally {
        looping = false;
      }
    })();
  }

  return {
    async start(id) {
      generation += 1;
      active = true;
      userId = id;
      run();
    },
    stop() {
      generation += 1;
      active = false;
      userId = null;
    },
    kick: run,
  };
}
