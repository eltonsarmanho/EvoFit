import { AppApiError } from '@/services/api/errors';
import { createOutbox, type Outbox } from '@/features/training/outbox/engine';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import type { DraftRow, OutboxRow } from '@/services/local-store/local-db';
import { migrate } from '@/services/local-store/migrations';
import * as outboxRepo from '@/services/local-store/outbox-repo';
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
let responders: ((payload: Payload) => Promise<void>)[];
let timers: { at: number; fn: () => void; cancelled: boolean }[];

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
  const row: Omit<DraftRow, 'user_id' | 'tried'> = {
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

const network = () => new AppApiError('network');
const http = (status: number, retryAfter?: number) =>
  new AppApiError('http', retryAfter === undefined ? { status } : { status, retryAfter });

describe('retry with growing wait (TRAIN-28)', () => {
  it('TRAIN-28: waits 5 s, then 15 s, then 45 s between tries, proven on the injected clock', async () => {
    await conclude('u1', 1, '40');
    const start = clock;
    answerNext(network());
    answerNext(network());
    answerNext(network());
    await outbox.start('u1');
    await idle();
    expect(sent).toHaveLength(1);
    expect(await row('u1', 1)).toMatchObject({ status: 'pending', attempts: 1, next_attempt_at: start + 5_000 });

    await advance(4_999);
    expect(sent).toHaveLength(1);
    await advance(1);
    expect(sent).toHaveLength(2);
    expect(await row('u1', 1)).toMatchObject({ attempts: 2, next_attempt_at: start + 5_000 + 15_000 });

    await advance(14_999);
    expect(sent).toHaveLength(2);
    await advance(1);
    expect(sent).toHaveLength(3);
    expect(await row('u1', 1)).toMatchObject({ attempts: 3, next_attempt_at: start + 5_000 + 15_000 + 45_000 });

    await advance(44_999);
    expect(sent).toHaveLength(3);
    await advance(1);
    expect(sent).toHaveLength(4);
    expect(await row('u1', 1)).toBeNull();
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 1 });
  });

  it('TRAIN-28: goes on with 2 min and then 5 min forever', async () => {
    await conclude('u1', 1, '40');
    await outbox.start('u1');
    const waits: number[] = [];
    for (let i = 0; i < 7; i += 1) {
      answerNext(network());
      if (i === 0) await idle();
      else await advance(waits[i - 1]);
      const stored = await row('u1', 1);
      waits.push(stored!.next_attempt_at - clock);
    }
    expect(waits).toEqual([5_000, 15_000, 45_000, 120_000, 300_000, 300_000, 300_000]);
  });

  it.each([408, 500, 502, 503])('TRAIN-28: HTTP %i is retried, not flagged', async (status) => {
    await conclude('u1', 1, '40');
    answerNext(http(status));
    await outbox.start('u1');
    await idle();
    expect(await row('u1', 1)).toMatchObject({ status: 'pending', attempts: 1 });
  });

  it('TRAIN-28: an invalid response is retried', async () => {
    await conclude('u1', 1, '40');
    answerNext(new AppApiError('invalid_response'));
    await outbox.start('u1');
    await idle();
    expect(await row('u1', 1)).toMatchObject({ status: 'pending', attempts: 1 });
  });

  it('TRAIN-28: HTTP 429 waits for the larger of the delay and retryAfter', async () => {
    await conclude('u1', 1, '40');
    await conclude('u1', 2, '50');
    answerNext(http(429, 60));
    answerNext(http(429, 2));
    await outbox.start('u1');
    await idle();
    expect((await row('u1', 1))!.next_attempt_at - clock).toBe(60_000);
    expect((await row('u1', 2))!.next_attempt_at - clock).toBe(5_000);
  });

  it('TRAIN-28: a failing item does not hold back a later one that is due', async () => {
    await conclude('u1', 1, '40');
    clock += 1;
    await conclude('u1', 2, '50');
    answerNext(network());
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40', '2:50']);
    expect(await row('u1', 2)).toBeNull();
    expect(await row('u1', 1)).not.toBeNull();
  });

  it('TRAIN-28: an item still waiting from a previous run is not sent early but is woken by the timer', async () => {
    await conclude('u1', 1, '40');
    await db.run('UPDATE outbox SET attempts = 2, next_attempt_at = ?', [clock + 45_000]);
    await outbox.start('u1');
    await idle();
    expect(sent).toEqual([]);
    await advance(44_999);
    expect(sent).toEqual([]);
    await advance(1);
    expect(weights()).toEqual(['1:40']);
  });

  it('TRAIN-28: no timer is armed and nothing is sent while offline; a kick resumes', async () => {
    await conclude('u1', 1, '40');
    await db.run('UPDATE outbox SET attempts = 1, next_attempt_at = ?', [clock + 5_000]);
    online = false;
    await outbox.start('u1');
    await advance(10_000);
    expect(sent).toEqual([]);
    online = true;
    outbox.kick();
    await idle();
    expect(weights()).toEqual(['1:40']);
  });

  it('TRAIN-26: no failure kind advances saved_version or removes the item', async () => {
    const failures = [network(), http(500), http(429, 3), http(422), http(404), new AppApiError('session_expired')];
    for (const [index, error] of failures.entries()) {
      await conclude('u1', 100 + index, '40');
      answerNext(error);
    }
    await outbox.start('u1');
    await idle();
    for (const index of failures.keys()) {
      expect(await draft('u1', 100 + index)).toMatchObject({ saved_version: 0 });
      expect(await row('u1', 100 + index)).not.toBeNull();
    }
  });
});

describe('attention (TRAIN-29)', () => {
  it.each([400, 404, 422, 409])('TRAIN-29: HTTP %i marks the item and it is never repeated alone', async (status) => {
    await conclude('u1', 1, '40');
    answerNext(http(status));
    await outbox.start('u1');
    await idle();
    expect(await row('u1', 1)).toMatchObject({ status: 'attention', last_status: status, sent_version: null });
    await advance(24 * 60 * 60 * 1000);
    outbox.kick();
    await idle();
    expect(sent).toHaveLength(1);
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 0 });
  });

  it('TRAIN-29: an item that needs attention does not stop the next ones', async () => {
    await conclude('u1', 1, '40');
    clock += 1;
    await conclude('u1', 2, '50');
    answerNext(http(422));
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40', '2:50']);
    expect(await row('u1', 2)).toBeNull();
    expect((await row('u1', 1))?.status).toBe('attention');
  });

  it('TRAIN-29: a payload that is not valid JSON needs attention without a request', async () => {
    await conclude('u1', 1, '40');
    await db.run("UPDATE outbox SET payload = 'not json'");
    clock += 1;
    await conclude('u1', 2, '50');
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['2:50']);
    expect((await row('u1', 1))?.status).toBe('attention');
  });
});

describe('pause when the session ends (TRAIN-32)', () => {
  it('TRAIN-32: puts the item back to pending without counting an attempt and stops the loop', async () => {
    await conclude('u1', 1, '40');
    clock += 1;
    await conclude('u1', 2, '50');
    await db.run('UPDATE outbox SET attempts = 2, next_attempt_at = 1234 WHERE exercise_id = 1');
    answerNext(new AppApiError('session_expired'));
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect(await row('u1', 1)).toMatchObject({ status: 'pending', attempts: 2, next_attempt_at: 1234, sent_version: null });
    expect((await row('u1', 2))?.status).toBe('pending');
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 0 });

    outbox.kick();
    await advance(60 * 60 * 1000);
    await idle();
    expect(weights()).toEqual(['1:40']);
  });

  it('TRAIN-32: the next start resumes the paused queue', async () => {
    await conclude('u1', 1, '40');
    clock += 1;
    await conclude('u1', 2, '50');
    answerNext(new AppApiError('session_expired'));
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40']);
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40', '1:40', '2:50']);
    expect(await row('u1', 1)).toBeNull();
    expect(await row('u1', 2)).toBeNull();
  });

  it('TRAIN-32: a fresh item that meets an expired session keeps attempts at 0', async () => {
    await conclude('u1', 1, '40');
    answerNext(new AppApiError('session_expired'));
    await outbox.start('u1');
    await idle();
    expect((await row('u1', 1))?.attempts).toBe(0);
  });
});

describe('newer conclusion during a failed send (TRAIN-33)', () => {
  it.each([
    ['a network failure', network()],
    ['a 5xx', http(503)],
    ['a 422', http(422)],
    ['an expired session', new AppApiError('session_expired')],
  ])('TRAIN-33: %s of the old version leaves the newer one pending and fresh', async (_name, error) => {
    await conclude('u1', 1, '40');
    const first = holdNext();
    holdNext(); // the follow-up request, if the engine sends it, stays in flight
    await outbox.start('u1');
    await idle();
    await conclude('u1', 1, '45');
    first.reject(error);
    await idle();
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 0, concluded_version: 2 });
    const stored = await row('u1', 1);
    expect(stored).toMatchObject({ version: 2, attempts: 0, last_status: null, payload: expect.stringContaining('"45"') });
    expect(['pending', 'sending']).toContain(stored?.status);
    if (error instanceof AppApiError && error.kind === 'session_expired') {
      expect(weights()).toEqual(['1:40']);
    } else {
      expect(weights()).toEqual(['1:40', '1:45']);
    }
  });
});

describe('start and stop (TRAIN-34, TRAIN-37, TRAIN-18)', () => {
  it('TRAIN-34: start turns an item left sending by a closed app into a pending one and sends it', async () => {
    await conclude('u1', 1, '40');
    await db.run("UPDATE outbox SET status = 'sending', sent_version = 1");
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect(await row('u1', 1)).toBeNull();
  });

  it('TRAIN-34: a second start for the same user does not duplicate the request in flight', async () => {
    await conclude('u1', 1, '40');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    await outbox.start('u1');
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect(maxInFlight).toBe(1);
    first.resolve();
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect(await row('u1', 1)).toBeNull();
  });

  it('TRAIN-34: stop then start of the same user waits for the request in flight, never doubling it', async () => {
    await conclude('u1', 1, '40');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    outbox.stop();
    const restarted = outbox.start('u1');
    await idle();
    expect(maxInFlight).toBe(1);
    expect(weights()).toEqual(['1:40']);
    first.resolve();
    await restarted;
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect(await row('u1', 1)).toBeNull();
  });

  it('TRAIN-18: never reads, resets or sends the rows of another user', async () => {
    await conclude('u2', 1, '99');
    await conclude('u2', 2, '98');
    await db.run("UPDATE outbox SET status = 'sending', sent_version = 1 WHERE user_id = 'u2' AND exercise_id = 2");
    await conclude('u1', 1, '40');
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40']);
    expect((await row('u2', 1))?.status).toBe('pending');
    expect((await row('u2', 2))?.status).toBe('sending');
    expect(await draft('u2', 1)).toMatchObject({ saved_version: 0 });
  });

  it('TRAIN-18: a row of another user returned by the lookup ends the pass instead of spinning', async () => {
    await conclude('u2', 1, '99');
    const foreign = (await row('u2', 1))!;
    const real = jest.requireActual('@/services/local-store/outbox-repo').nextDue;
    let lookups = 0;
    const spy = jest.spyOn(outboxRepo, 'nextDue').mockImplementation(async (...args) => {
      lookups += 1;
      return lookups <= 50 ? foreign : real(...args); // bounded, so a regression fails instead of hanging
    });
    await outbox.start('u1');
    await idle();
    expect(lookups).toBeLessThan(5);
    expect(weights()).toEqual([]);
    expect((await row('u2', 1))?.status).toBe('pending');
    spy.mockRestore();
  });

  it('TRAIN-18: switching users sends the new user only, one request at a time', async () => {
    await conclude('u1', 1, '40');
    await conclude('u2', 1, '99');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    const switched = outbox.start('u2');
    await idle();
    expect(weights()).toEqual(['1:40']);
    first.resolve();
    await switched;
    await idle();
    expect(weights()).toEqual(['1:40', '1:99']);
    expect(maxInFlight).toBe(1);
    expect(await row('u1', 1)).toBeNull();
    expect(await row('u2', 1)).toBeNull();
  });

  it('TRAIN-37: after stop nothing more is sent and the rows stay in SQLite', async () => {
    await conclude('u1', 1, '40');
    clock += 1;
    await conclude('u1', 2, '50');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    outbox.stop();
    first.resolve();
    await idle();
    expect(weights()).toEqual(['1:40']);
    // The answer of the request already on the wire is still recorded.
    expect(await row('u1', 1)).toBeNull();
    expect(await draft('u1', 1)).toMatchObject({ saved_version: 1 });
    expect((await row('u1', 2))?.status).toBe('pending');
    outbox.kick();
    await advance(60 * 60 * 1000);
    expect(weights()).toEqual(['1:40']);
  });

  it('TRAIN-37: stop cancels a pending retry timer and keeps the waiting item', async () => {
    await conclude('u1', 1, '40');
    answerNext(network());
    await outbox.start('u1');
    await idle();
    outbox.stop();
    await advance(10 * 60 * 1000);
    expect(sent).toHaveLength(1);
    expect(await row('u1', 1)).toMatchObject({ status: 'pending', attempts: 1 });
  });

  it('TRAIN-37: a failed request that was in flight at stop leaves its item pending', async () => {
    await conclude('u1', 1, '40');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    outbox.stop();
    first.reject(network());
    await idle();
    expect(await row('u1', 1)).toMatchObject({ status: 'pending', attempts: 1 });
    expect(sent).toHaveLength(1);
  });

  it('TRAIN-37: when the same user starts again, the queue is sent', async () => {
    await conclude('u1', 1, '40');
    online = false;
    await outbox.start('u1');
    outbox.stop();
    online = true;
    outbox.kick();
    await idle();
    expect(sent).toEqual([]);
    await outbox.start('u1');
    await idle();
    expect(weights()).toEqual(['1:40']);
  });

  it('TRAIN-37: kick and a start superseded by stop send nothing', async () => {
    await conclude('u1', 1, '40');
    const starting = outbox.start('u1');
    outbox.stop();
    await starting;
    outbox.kick();
    await idle();
    expect(sent).toEqual([]);
  });
});

describe('unexpected failures of the local database', () => {
  it('recovers: the loop does not throw out, restores the sending item and tries again after 5 s', async () => {
    await conclude('u1', 1, '40');
    let failures = 1;
    const flaky = {
      ...db,
      transaction: (task: Parameters<typeof db.transaction>[0]) => {
        if (failures > 0) {
          failures -= 1;
          return Promise.reject(new Error('disk full'));
        }
        return db.transaction(task);
      },
    } as typeof db;
    outbox.stop();
    outbox = createOutbox({
      db: flaky,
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
      },
    });
    await outbox.start('u1');
    await idle();
    expect(sent).toEqual([]);
    await advance(5_000);
    expect(weights()).toEqual(['1:40']);
    expect(await row('u1', 1)).toBeNull();
  });
});

describe('flushNow (TRAIN-40)', () => {
  it('TRAIN-40: sends the waiting items ignoring their wait and resolves with nothing remaining', async () => {
    await conclude('u1', 1, '40');
    clock += 1;
    await conclude('u1', 2, '50');
    await db.run('UPDATE outbox SET attempts = 2, next_attempt_at = ?', [clock + 45_000]);
    await outbox.start('u1');
    await idle();
    expect(sent).toEqual([]);
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 0 });
    expect(weights()).toEqual(['1:40', '2:50']);
    expect(timers.filter((timer) => !timer.cancelled)).toEqual([]);
  });

  it('TRAIN-40: resolves with the count still unsent when a send fails again', async () => {
    await conclude('u1', 1, '40');
    clock += 1;
    await conclude('u1', 2, '50');
    clock += 1;
    await conclude('u1', 3, '60');
    answerNext();
    answerNext(network());
    answerNext(http(422));
    await outbox.start('u1');
    await idle();
    answerNext(network()); // the second item fails again when "send now" retries it
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 2 });
    expect(await row('u1', 1)).toBeNull();
    expect((await row('u1', 2))?.status).toBe('pending');
    expect((await row('u1', 3))?.status).toBe('attention');
  });

  it('TRAIN-40: never sends an item that needs attention, but counts it', async () => {
    await conclude('u1', 1, '40');
    answerNext(http(422));
    await outbox.start('u1');
    await idle();
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 1 });
    expect(sent).toHaveLength(1);
  });

  it('TRAIN-40: without connection it resolves at once with the current count and sends nothing', async () => {
    await conclude('u1', 1, '40');
    await conclude('u1', 2, '50');
    online = false;
    await outbox.start('u1');
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 2 });
    expect(sent).toEqual([]);
    expect(timers.filter((timer) => !timer.cancelled)).toEqual([]);
  });

  it('TRAIN-40: counts only the items of the current user', async () => {
    await conclude('u1', 1, '40');
    await conclude('u2', 1, '99');
    await conclude('u2', 2, '98');
    online = false;
    await outbox.start('u1');
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 1 });
    online = true;
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 0 });
    expect(weights()).toEqual(['1:40']);
    expect(await row('u2', 1)).not.toBeNull();
  });

  it('TRAIN-40: resolves with the remaining count when the deadline passes', async () => {
    await conclude('u1', 1, '40');
    await conclude('u1', 2, '50');
    holdNext(); // never answered
    await outbox.start('u1');
    await idle();
    let result: { remaining: number } | null = null;
    void outbox.flushNow(20_000).then((value) => {
      result = value;
    });
    await idle();
    await advance(19_999);
    expect(result).toBeNull();
    await advance(1);
    expect(result).toEqual({ remaining: 2 });
  });

  it('TRAIN-40: waits for the request already in flight and for the rest of the queue', async () => {
    await conclude('u1', 1, '40');
    clock += 1;
    await conclude('u1', 2, '50');
    const first = holdNext();
    await outbox.start('u1');
    await idle();
    let result: { remaining: number } | null = null;
    void outbox.flushNow(20_000).then((value) => {
      result = value;
    });
    await idle();
    expect(result).toBeNull();
    first.resolve();
    await idle();
    expect(result).toEqual({ remaining: 0 });
    expect(weights()).toEqual(['1:40', '2:50']);
    expect(maxInFlight).toBe(1);
  });

  it('TRAIN-40: with the session paused it sends nothing and reports the count', async () => {
    await conclude('u1', 1, '40');
    answerNext(new AppApiError('session_expired'));
    await outbox.start('u1');
    await idle();
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 1 });
    expect(sent).toHaveLength(1);
  });

  it('TRAIN-40: before start and after stop it resolves with nothing remaining and sends nothing', async () => {
    await conclude('u1', 1, '40');
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 0 });
    await outbox.start('u1');
    outbox.stop();
    expect(await outbox.flushNow(20_000)).toEqual({ remaining: 0 });
    expect(sent).toEqual([]);
  });
});

describe('kick after the connection or the foreground returns (TRAIN-28)', () => {
  it('TRAIN-28: a plain kick respects the wait of a retrying item', async () => {
    await conclude('u1', 1, '40');
    answerNext(network());
    await outbox.start('u1');
    await idle();
    outbox.kick();
    await idle();
    expect(sent).toHaveLength(1);
  });

  it('TRAIN-28: a kick that restarts the wait retries the waiting items now', async () => {
    await conclude('u1', 1, '40');
    answerNext(network());
    await outbox.start('u1');
    await idle();
    outbox.kick({ resetWait: true });
    await idle();
    expect(sent).toHaveLength(2);
    expect(await row('u1', 1)).toBeNull();
  });

  it('TRAIN-28: a restarted wait does not wake an item that needs attention', async () => {
    await conclude('u1', 1, '40');
    answerNext(http(422));
    await outbox.start('u1');
    await idle();
    outbox.kick({ resetWait: true });
    await idle();
    expect(sent).toHaveLength(1);
  });
});

describe('subscribe (TRAIN-40)', () => {
  it('notifies every state change: sending, saved, retry, attention, pause, stop', async () => {
    const listener = jest.fn();
    outbox.subscribe(listener);
    await conclude('u1', 1, '40');
    const held = holdNext();
    await outbox.start('u1');
    await idle();
    const whileSending = listener.mock.calls.length;
    expect(whileSending).toBeGreaterThan(0);
    held.resolve();
    await idle();
    const afterSaved = listener.mock.calls.length;
    expect(afterSaved).toBeGreaterThan(whileSending);

    await conclude('u1', 2, '50');
    answerNext(network());
    outbox.kick();
    await idle();
    const afterRetry = listener.mock.calls.length;
    expect(afterRetry).toBeGreaterThan(afterSaved);

    await conclude('u1', 3, '60');
    answerNext(http(422));
    outbox.kick();
    await idle();
    const afterAttention = listener.mock.calls.length;
    expect(afterAttention).toBeGreaterThan(afterRetry);

    await conclude('u1', 4, '70');
    answerNext(new AppApiError('session_expired'));
    outbox.kick();
    await idle();
    const afterPause = listener.mock.calls.length;
    expect(afterPause).toBeGreaterThan(afterAttention);

    outbox.stop();
    expect(listener.mock.calls.length).toBeGreaterThan(afterPause);
  });

  it('TRAIN-40: the returned function cancels the subscription', async () => {
    const listener = jest.fn();
    const unsubscribe = outbox.subscribe(listener);
    unsubscribe();
    await conclude('u1', 1, '40');
    await outbox.start('u1');
    await idle();
    outbox.stop();
    expect(listener).not.toHaveBeenCalled();
  });

  it('TRAIN-40: a listener that throws does not break the others nor the loop', async () => {
    const good = jest.fn();
    outbox.subscribe(() => {
      throw new Error('listener bug');
    });
    outbox.subscribe(good);
    await conclude('u1', 1, '40');
    await outbox.start('u1');
    await idle();
    expect(good).toHaveBeenCalled();
    expect(await row('u1', 1)).toBeNull();
  });
});

describe('TOG-04: nothing is sent while a record is being removed', () => {
  const tried = async (exerciseId: number) =>
    (await db.first<{ tried: number }>('SELECT tried FROM drafts WHERE user_id = ? AND exercise_id = ?', ['7', exerciseId]))?.tried;

  it('marks the draft as tried when its send starts, not before', async () => {
    await conclude('7', 1, '40');
    expect(await tried(1)).toBe(0);

    build();
    await outbox.start('7');
    await idle();

    expect(await tried(1)).toBe(1);
  });

  it('holds a new conclusion until the task ends, then sends it', async () => {
    build();
    await outbox.start('7');
    let during = -1;

    await outbox.exclusive(async () => {
      await conclude('7', 2, '50');
      outbox.kick();
      await idle();
      during = (await db.all('SELECT * FROM outbox')).length;
    });
    await idle();

    expect(during).toBe(1);
    expect(await db.all('SELECT * FROM outbox')).toHaveLength(0);
  });

  it('tells the task when the queue changed owner', async () => {
    build();
    await outbox.start('7');

    const current = await outbox.exclusive(async (isCurrent) => {
      const first = isCurrent();
      outbox.stop();
      return [first, isCurrent()];
    });

    expect(current).toEqual([true, false]);
  });
});

describe('TOG-09: the confirmation is dated', () => {
  it('moves the draft to the time the server confirmed it', async () => {
    await conclude('7', 1, '40');
    clock += 5000;
    answerNext();
    build();
    await outbox.start('7');
    await idle();

    expect(await db.first('SELECT updated_at FROM drafts WHERE exercise_id = 1')).toEqual({ updated_at: clock });
  });
});
