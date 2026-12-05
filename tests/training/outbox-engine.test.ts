import { createOutbox, type Outbox } from '@/features/training/outbox/engine';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import type { DraftRow, OutboxRow } from '@/services/local-store/local-db';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

type Payload = { schedule_id: number; exercise_id: number; actual_weight: string };
type Deferred = { resolve(): void; reject(error: unknown): void };

/** Lets every promise of the engine and of the in-memory SQL run. No timers: the clock is fake. */
const idle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let db: TestDb;
let outbox: Outbox;
let clock: number;
let online: boolean;
let sent: Payload[];
let inFlight: number;
let maxInFlight: number;
let responders: Array<(payload: Payload) => Promise<void>>;
let timers: Array<{ at: number; fn: () => void; cancelled: boolean }>;

/** The next send waits until the test settles it. */
function holdNext(): Deferred {
  let handle!: Deferred;
  responders.push(
    () =>
      new Promise<void>((resolve, reject) => {
        handle = { resolve, reject };
      }),
  );
  return {
    resolve: () => handle.resolve(),
    reject: (error) => handle.reject(error),
  };
}

/** The next send answers right away with `error` (or succeeds without it). */
function answerNext(error?: unknown) {
  responders.push(() => (error === undefined ? Promise.resolve() : Promise.reject(error)));
}

/** Moves the fake clock and fires the timers that became due, letting the engine react. */
async function advance(ms: number) {
  clock += ms;
  for (const timer of [...timers].sort((a, b) => a.at - b.at)) {
    if (!timer.cancelled && timer.at <= clock) {
      timer.cancelled = true;
      timer.fn();
    }
  }
  await idle();
}

function build() {
  outbox = createOutbox({
    db,
    now: () => clock,
    isOnline: () => online,
    setTimer: (fn, ms) => {
      const timer = { at: clock + ms, fn, cancelled: false };
      timers.push(timer);
      return timer;
    },
    clearTimer: (handle) => {
      (handle as { cancelled: boolean }).cancelled = true;
    },
    send: async (payload) => {
      sent.push(payload as Payload);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      try {
        await (responders.shift() ?? (() => Promise.resolve()))(payload as Payload);
      } finally {
        inFlight -= 1;
      }
    },
  });
}

beforeEach(async () => {
  db = await createSqliteDb();
  await migrate(db);
  clock = 1_000_000;
  online = true;
  sent = [];
  inFlight = 0;
  maxInFlight = 0;
  responders = [];
  timers = [];
  build();
});
afterEach(() => {
  outbox.stop();
  db.close();
});

/** What the student does on "Concluir": the draft and the queue item, like `draft-store.conclude()`. */
async function conclude(userId: string, exerciseId: number, weight: string, scheduleId = 10): Promise<number> {
  const payload: Payload = { schedule_id: scheduleId, exercise_id: exerciseId, actual_weight: weight };
  const version = await enqueue(db, userId, {
    schedule_id: scheduleId,
    exercise_id: exerciseId,
    payload: JSON.stringify(payload),
    now: clock,
  });
  const row: Omit<DraftRow, 'user_id'> = {
    schedule_id: scheduleId,
    exercise_id: exerciseId,
    workout_date: '2026-12-04',
    loads: JSON.stringify([weight]),
    checked: '[true]',
    concluded_version: version,
    saved_version: 0,
    dirty: 0,
    updated_at: clock,
  };
  const existing = await draft(userId, exerciseId, scheduleId);
  await upsertDraft(db, userId, { ...row, saved_version: existing?.saved_version ?? 0 });
  return version;
}

const draft = (userId: string, exerciseId: number, scheduleId = 10) =>
  db.first<DraftRow>('SELECT * FROM drafts WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?', [
    userId,
    scheduleId,
    exerciseId,
  ]);
const row = (userId: string, exerciseId: number, scheduleId = 10) =>
  db.first<OutboxRow>('SELECT * FROM outbox WHERE user_id = ? AND schedule_id = ? AND exercise_id = ?', [
    userId,
    scheduleId,
    exerciseId,
  ]);
const weights = () => sent.map((payload) => `${payload.exercise_id}:${payload.actual_weight}`);

describe('send loop (TRAIN-25)', () => {
  it('TRAIN-25: sends one item at a time, in the order they were queued', async () => {
    await conclude('u1', 3, '30');
    clock += 10;
    await conclude('u1', 1, '10');
    clock += 10;
    await conclude('u1', 2, '20');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['3:30']);
    first.resolve();
    await idle();
    expect(weights()).toEqual(['3:30', '1:10', '2:20']);
    expect(maxInFlight).toBe(1);
    expect(await row('u1', 3)).toBeNull();
    expect(await row('u1', 1)).toBeNull();
    expect(await row('u1', 2)).toBeNull();
  });

  it('TRAIN-25: sends the JSON stored in the item as the request body', async () => {
    await conclude('u1', 1, '40');
    await outbox.start('u1');
    await idle();
    expect(sent).toEqual([{ schedule_id: 10, exercise_id: 1, actual_weight: '40' }]);
  });

  it('TRAIN-25: a kick after a new conclusion sends it without restarting', async () => {
    await outbox.start('u1');
    await idle();
    expect(sent).toEqual([]);
    await conclude('u1', 1, '40');
    outbox.kick();
    await idle();
    expect(weights()).toEqual(['1:40']);
  });

  it('TRAIN-25: a kick during a send does not start a second request', async () => {
    await conclude('u1', 1, '40');
    await conclude('u1', 2, '50');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    outbox.kick();
    outbox.kick();
    await idle();
    expect(weights()).toEqual(['1:40']);
    first.resolve();
    await idle();
    expect(weights()).toEqual(['1:40', '2:50']);
    expect(maxInFlight).toBe(1);
  });

  it('TRAIN-25: a kick that lands as the loop finishes is not lost', async () => {
    await conclude('u1', 1, '40');
    await outbox.start('u1');
    await idle();
    await conclude('u1', 2, '50');
    outbox.kick();
    await conclude('u1', 3, '60');
    outbox.kick();
    await idle();
    expect(weights()).toEqual(['1:40', '2:50', '3:60']);
  });

  it('TRAIN-25: sends nothing without connection and resumes with a kick when it returns', async () => {
    online = false;
    await conclude('u1', 1, '40');
    await outbox.start('u1');
    outbox.kick();
    await idle();
    expect(sent).toEqual([]);
    expect((await row('u1', 1))?.status).toBe('pending');
    online = true;
    outbox.kick();
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect(await row('u1', 1)).toBeNull();
  });

  it('TRAIN-25: going offline between two items stops the loop before the next request', async () => {
    await conclude('u1', 1, '40');
    await conclude('u1', 2, '50');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    online = false;
    first.resolve();
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect((await row('u1', 2))?.status).toBe('pending');
  });
});

describe('confirmation (TRAIN-26)', () => {
  it('TRAIN-26: only the 2xx removes the item and records the sent version as saved', async () => {
    await conclude('u1', 1, '40');
    const pending = holdNext();
    await outbox.start('u1');
    await idle();
    // In flight: neither removed nor saved.
    expect(await row('u1', 1)).toMatchObject({ status: 'sending', sent_version: 1 });
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 0, dirty: 0, concluded_version: 1 });
    pending.resolve();
    await idle();
    expect(await row('u1', 1)).toBeNull();
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 1, concluded_version: 1, dirty: 0 });
  });

  it('TRAIN-26: a rejected send never advances saved_version nor removes the item', async () => {
    await conclude('u1', 1, '40');
    answerNext(new Error('offline'));
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 0 });
    expect(await row('u1', 1)).not.toBeNull();
    expect((await row('u1', 1))?.status).not.toBe('sending');
  });

  it('TRAIN-26: confirming one exercise does not mark another one saved', async () => {
    await conclude('u1', 1, '40');
    await conclude('u1', 2, '50');
    answerNext();
    answerNext(new Error('offline'));
    await outbox.start('u1');
    await idle();
    expect((await draft('u1', 1))?.saved_version).toBe(1);
    expect((await draft('u1', 2))?.saved_version).toBe(0);
  });
});

describe('conclusion during a send (TRAIN-33)', () => {
  it('TRAIN-33: sends the newer state after the one in flight, never two requests of the key', async () => {
    await conclude('u1', 1, '40');
    const first = holdNext();
    const second = holdNext();
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40']);

    // The student changes the load and concludes again while the first request is in flight.
    expect(await conclude('u1', 1, '45')).toBe(2);
    outbox.kick();
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect(maxInFlight).toBe(1);

    first.resolve();
    await idle();
    // The first confirmation covers version 1 only: not saved, back to pending with a fresh counter.
    expect(weights()).toEqual(['1:40', '1:45']);
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 1, concluded_version: 2 });
    expect(await row('u1', 1)).toMatchObject({ status: 'sending', sent_version: 2, attempts: 0 });

    second.resolve();
    await idle();
    expect(await row('u1', 1)).toBeNull();
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 2, concluded_version: 2, dirty: 0 });
    expect(maxInFlight).toBe(1);
  });

  it('TRAIN-33: the exercise is not saved for the newer version while the first confirmation settles', async () => {
    await conclude('u1', 1, '40');
    const first = holdNext();
    const second = holdNext();
    await outbox.start('u1');
    await idle();
    await conclude('u1', 1, '45');
    first.resolve();
    await idle();
    const current = await draft('u1', 1);
    const queued = await row('u1', 1);
    // A queue row exists and the saved version is behind the concluded one.
    expect(queued).not.toBeNull();
    expect(current!.saved_version).toBeLessThan(current!.concluded_version);
    second.resolve();
    await idle();
  });

  it('TRAIN-33: several conclusions during one send collapse into a single follow-up request', async () => {
    await conclude('u1', 1, '40');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    await conclude('u1', 1, '45');
    await conclude('u1', 1, '50');
    first.resolve();
    await idle();
    expect(weights()).toEqual(['1:40', '1:50']);
    expect(await row('u1', 1)).toBeNull();
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 3, concluded_version: 3 });
  });
});
