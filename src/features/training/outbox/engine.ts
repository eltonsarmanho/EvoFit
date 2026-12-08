import { classify } from '@/features/training/outbox/classify';
import { delayFor } from '@/features/training/outbox/backoff';
import type { ExecutionPayload } from '@/features/training/domain/payload';
import { markDraftSaved, markDraftTried } from '@/services/local-store/drafts-repo';
import type { LocalDb, OutboxRow } from '@/services/local-store/local-db';
import {
  countUnsent,
  getOutboxItem,
  markAttention,
  markRetry,
  markSending,
  nextDue,
  nextWakeAt,
  remove,
  requeue,
  resetSendingToPending,
  wakePending,
} from '@/services/local-store/outbox-repo';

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
  /** Takes over the queue of `userId` (or resumes it after a pause); sends nothing of anyone else. */
  start(userId: string): Promise<void>;
  /** Nothing is sent after this; the rows stay in SQLite (TRAIN-37). */
  stop(): void;
  /**
   * Wakes the loop (new item, connection back, app in the foreground). `resetWait` also makes the
   * items that are waiting between tries due now (TRAIN-28: the wait restarts when the connection returns).
   */
  kick(options?: { resetWait?: boolean }): void;
  /**
   * "Send now" (TRAIN-40): sends what is queued ignoring the waits and resolves with the count
   * still unsent when the queue ends its pass or `timeoutMs` passes. Offline it answers at once.
   */
  flushNow(timeoutMs: number): Promise<{ remaining: number }>;
  /**
   * Runs `task` with nothing being sent and nothing starting, so what it removes on the server cannot be sent again
   * meanwhile (TOG-04). `isCurrent` turns false when the queue changes owner.
   */
  exclusive<T>(task: (isCurrent: () => boolean) => Promise<T>): Promise<T>;
  /** `listener` runs after every change of an item's state made by the engine; returns the cancel function. */
  subscribe(listener: () => void): () => void;
};

/** What happened to the item the loop just handled. */
type Outcome = 'continue' | 'pause';

/**
 * Sends the queued conclusions one request at a time, oldest first (TRAIN-25). An item leaves
 * the queue and its exercise becomes saved only after a 2xx (TRAIN-26). One loop at a time
 * means two requests of the same key are never in flight together (TRAIN-33).
 */
export function createOutbox(deps: OutboxDeps): Outbox {
  const { db, send, now, setTimer, clearTimer, isOnline } = deps;

  /** Bumped by every `start` and `stop`: a loop of an older generation ends at its next check. */
  let generation = 0;
  let active = false;
  let paused = false;
  let holds = 0;
  let userId: string | null = null;
  let loop: Promise<void> | null = null;
  let again = false;
  let timer: unknown = null;
  const listeners = new Set<() => void>();

  function notify(): void {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
        // a faulty observer must not stop the queue
      }
    }
  }

  function disarm(): void {
    if (timer === null) return;
    clearTimer(timer);
    timer = null;
  }

  /** One timer at most: wakes the loop when the earliest waiting item is due. */
  function arm(gen: number, at: number): void {
    disarm();
    timer = setTimer(() => {
      timer = null;
      if (gen === generation) run();
    }, Math.max(0, at - now()));
  }

  /** `pending` -> `sending` and the read of the claimed row in one step, so the payload and `sent_version` match. */
  function claim(user: string, due: OutboxRow): Promise<OutboxRow | null> {
    return db.transaction(async (tx) => {
      await markSending(tx, user, due.schedule_id, due.exercise_id);
      await markDraftTried(tx, user, due.schedule_id, due.exercise_id);
      const claimed = await getOutboxItem(tx, user, due.schedule_id, due.exercise_id);
      return claimed?.status === 'sending' ? claimed : null;
    });
  }

  /** The request failed: decide by `classify`, never touching the saved state (TRAIN-26). */
  function fail(user: string, item: OutboxRow, error: unknown): Promise<Outcome> {
    const failure = classify(error);
    const sentVersion = item.sent_version ?? item.version;
    return db.transaction(async (tx) => {
      const { schedule_id: scheduleId, exercise_id: exerciseId } = item;
      const current = await getOutboxItem(tx, user, scheduleId, exerciseId);
      const outcome: Outcome = failure.action === 'pause' ? 'pause' : 'continue';
      if (!current) return outcome; // discarded while in flight
      if (current.version !== sentVersion) {
        // A newer conclusion never failed: it goes next with a fresh counter, whatever happened to the old one.
        await requeue(tx, user, scheduleId, exerciseId);
      } else if (failure.action === 'pause') {
        await markRetry(tx, user, scheduleId, exerciseId, item.attempts, item.next_attempt_at);
      } else if (failure.action === 'attention') {
        await markAttention(tx, user, scheduleId, exerciseId, failure.status);
      } else {
        const wait = Math.max(delayFor(item.attempts), (failure.retryAfter ?? 0) * 1000);
        await markRetry(tx, user, scheduleId, exerciseId, item.attempts + 1, now() + wait);
      }
      return outcome;
    });
  }

  async function attempt(user: string, item: OutboxRow): Promise<Outcome> {
    const sentVersion = item.sent_version ?? item.version;
    let payload: unknown;
    try {
      payload = JSON.parse(item.payload);
    } catch {
      payload = null;
    }
    if (typeof payload !== 'object' || payload === null) {
      // Unreadable body: no request can fix it, so it waits for the student instead of blocking the queue.
      await markAttention(db, user, item.schedule_id, item.exercise_id, 0);
      return 'continue';
    }
    try {
      await send(payload as ExecutionPayload);
    } catch (error) {
      return fail(user, item, error);
    }
    await db.transaction(async (tx) => {
      await markDraftSaved(tx, user, item.schedule_id, item.exercise_id, sentVersion, now());
      await remove(tx, user, item.schedule_id, item.exercise_id, sentVersion);
    });
    return 'continue';
  }

  async function drain(user: string, gen: number): Promise<void> {
    while (gen === generation && holds === 0 && isOnline()) {
      const due = await nextDue(db, user, now());
      if (gen !== generation) return;
      if (!due) {
        const at = await nextWakeAt(db, user);
        if (at !== null && gen === generation) arm(gen, at);
        return;
      }
      if (due.user_id !== user) return; // never send another user's row; looping on it would never end
      const claimed = await claim(user, due);
      if (!claimed) continue;
      if (gen !== generation) {
        await markRetry(db, user, claimed.schedule_id, claimed.exercise_id, claimed.attempts, claimed.next_attempt_at);
        return;
      }
      notify();
      const outcome = await attempt(user, claimed);
      notify();
      if (outcome === 'pause') {
        if (gen === generation) paused = true;
        return;
      }
    }
  }

  async function guardedDrain(user: string, gen: number): Promise<void> {
    disarm(); // the pass re-arms the timer for whatever still waits
    try {
      await drain(user, gen);
    } catch {
      // The local database failed: nothing can be in flight here, so a `sending` row is only a leftover.
      try {
        await resetSendingToPending(db, user);
      } catch {
        // nothing more to do; the timer below tries again
      }
      if (gen === generation) arm(gen, now() + delayFor(0));
    }
  }

  function run(): void {
    if (!active || paused || holds > 0 || userId === null) return;
    if (loop) {
      again = true;
      return;
    }
    const gen = generation;
    const user = userId;
    loop = (async () => {
      try {
        do {
          again = false;
          await guardedDrain(user, gen);
        } while (again && gen === generation && !paused);
      } finally {
        loop = null;
      }
    })();
  }

  function stop(): void {
    generation += 1;
    active = false;
    paused = false;
    userId = null;
    disarm();
    notify();
  }

  /** Resolves when the running pass is over; a pass woken meanwhile is part of the same promise. */
  async function settled(): Promise<void> {
    while (loop) await loop;
  }

  return {
    async start(id) {
      if (active && !paused && userId === id) {
        run();
        return;
      }
      stop();
      const gen = generation;
      // A request of the previous owner may still be on the wire: wait for it so two never overlap.
      if (loop) await loop;
      if (gen !== generation) return;
      await resetSendingToPending(db, id);
      if (gen !== generation) return;
      active = true;
      userId = id;
      notify();
      run();
    },
    stop,
    kick(options) {
      if (!options?.resetWait) {
        run();
        return;
      }
      const gen = generation;
      const user = userId;
      if (!active || paused || user === null) return;
      void wakePending(db, user, now()).then(
        () => {
          if (gen === generation) run();
        },
        () => undefined,
      );
    },
    async flushNow(timeoutMs) {
      const gen = generation;
      const user = userId;
      if (!active || user === null) return { remaining: 0 };
      if (paused || !isOnline()) return { remaining: await countUnsent(db, user) };
      await wakePending(db, user, now());
      if (gen !== generation) return { remaining: 0 };
      run();
      let deadline: unknown;
      const expired = new Promise<void>((resolve) => {
        deadline = setTimer(resolve, timeoutMs);
      });
      await Promise.race([settled(), expired]);
      clearTimer(deadline);
      return { remaining: await countUnsent(db, user) };
    },
    async exclusive(task) {
      const gen = generation;
      holds += 1;
      try {
        await settled();
        return await task(() => gen === generation);
      } finally {
        holds -= 1;
        notify();
        run();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
