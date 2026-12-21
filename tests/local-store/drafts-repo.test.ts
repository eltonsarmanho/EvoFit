import { enqueue, markAttention } from '@/services/local-store/outbox-repo';
import {
  concludedDraftCounts,
  concludedDraftDates,
  deleteDraft,
  deleteUnconcludedDraftsOnDate,
  getDrafts,
  markDraftSaved,
  purgeConfirmedDraftsOlderThan,
  upsertDraft,
  type DraftInput,
} from '@/services/local-store/drafts-repo';
import type { DraftRow } from '@/services/local-store/local-db';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let db: TestDb;
beforeEach(async () => {
  db = await createSqliteDb();
  await migrate(db);
});
afterEach(() => db.close());

function draft(overrides: Partial<DraftInput> = {}): DraftInput {
  return {
    schedule_id: 10,
    exercise_id: 1,
    workout_date: '2026-12-04',
    loads: '["40","40"]',
    checked: '[true,false]',
    concluded_version: 0,
    saved_version: 0,
    dirty: 0,
    updated_at: 1000,
    skip_reason: null,
    ...overrides,
  };
}

async function all(userId: string): Promise<DraftRow[]> {
  return db.all<DraftRow>('SELECT * FROM drafts WHERE user_id = ? ORDER BY schedule_id, exercise_id', [userId]);
}

describe('getDrafts / upsertDraft (TRAIN-16, TRAIN-17, TRAIN-18)', () => {
  it('stores a draft and returns it for the same user and schedule', async () => {
    await upsertDraft(db, 'u1', draft());
    expect(await getDrafts(db, 'u1', 10)).toEqual([{ user_id: 'u1', ...draft(), tried: 0 }]);
  });

  it('replaces the draft of the same key instead of adding a row', async () => {
    await upsertDraft(db, 'u1', draft());
    await upsertDraft(db, 'u1', draft({ loads: '["42.5","42.5"]', checked: '[true,true]', updated_at: 2000 }));
    const rows = await getDrafts(db, 'u1', 10);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ loads: '["42.5","42.5"]', checked: '[true,true]', updated_at: 2000 });
  });

  it('keeps saved_version across an upsert: only the server confirmation moves it', async () => {
    await upsertDraft(db, 'u1', draft({ concluded_version: 1 }));
    await markDraftSaved(db, 'u1', 10, 1, 1);
    await upsertDraft(db, 'u1', draft({ concluded_version: 2, saved_version: 0, dirty: 1 }));
    expect((await getDrafts(db, 'u1', 10))[0]).toMatchObject({ concluded_version: 2, saved_version: 1, dirty: 1 });
  });

  it('returns only the drafts of the asked schedule, ordered by exercise', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 2 }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 1 }));
    await upsertDraft(db, 'u1', draft({ schedule_id: 11 }));
    const rows = await getDrafts(db, 'u1', 10);
    expect(rows.map((row) => row.exercise_id)).toEqual([1, 2]);
  });

  it('never returns or touches the drafts of another user (TRAIN-18)', async () => {
    await upsertDraft(db, 'u1', draft({ loads: '["40"]' }));
    await upsertDraft(db, 'u2', draft({ loads: '["99"]' }));
    expect((await getDrafts(db, 'u1', 10)).map((row) => row.loads)).toEqual(['["40"]']);
    expect((await getDrafts(db, 'u2', 10)).map((row) => row.loads)).toEqual(['["99"]']);
    expect(await getDrafts(db, 'u3', 10)).toEqual([]);
  });

  it('propagates a database failure (input of TRAIN-19)', async () => {
    await expect(upsertDraft(db, 'u1', draft({ loads: null as unknown as string }))).rejects.toThrow();
    await db.run('DROP TABLE drafts');
    await expect(getDrafts(db, 'u1', 10)).rejects.toThrow();
  });
});

describe('markDraftSaved (TRAIN-15, TRAIN-33)', () => {
  it('TRAIN-15: keeps dirty when the confirmed version is the concluded one (an edit made after the conclusion is still unsent)', async () => {
    await upsertDraft(db, 'u1', draft({ concluded_version: 2, dirty: 1 }));
    await markDraftSaved(db, 'u1', 10, 1, 2);
    expect((await getDrafts(db, 'u1', 10))[0]).toMatchObject({ saved_version: 2, dirty: 1 });
  });

  it('sets saved_version and leaves a clean draft clean', async () => {
    await upsertDraft(db, 'u1', draft({ concluded_version: 2, dirty: 0 }));
    await markDraftSaved(db, 'u1', 10, 1, 2);
    expect((await getDrafts(db, 'u1', 10))[0]).toMatchObject({ saved_version: 2, dirty: 0 });
  });

  it('TRAIN-15: a new conclusion clears dirty', async () => {
    await upsertDraft(db, 'u1', draft({ concluded_version: 2, saved_version: 2, dirty: 1 }));
    await upsertDraft(db, 'u1', draft({ concluded_version: 3, saved_version: 2, dirty: 0 }));
    expect((await getDrafts(db, 'u1', 10))[0]).toMatchObject({ concluded_version: 3, saved_version: 2, dirty: 0 });
  });

  it('keeps dirty when the confirmed version is older than the concluded one', async () => {
    await upsertDraft(db, 'u1', draft({ concluded_version: 3, dirty: 1 }));
    await markDraftSaved(db, 'u1', 10, 1, 2);
    expect((await getDrafts(db, 'u1', 10))[0]).toMatchObject({ saved_version: 2, concluded_version: 3, dirty: 1 });
  });

  it('does not lower saved_version', async () => {
    await upsertDraft(db, 'u1', draft({ concluded_version: 3 }));
    await markDraftSaved(db, 'u1', 10, 1, 3);
    await markDraftSaved(db, 'u1', 10, 1, 2);
    expect((await getDrafts(db, 'u1', 10))[0].saved_version).toBe(3);
  });

  it('does not touch the draft of another user (TRAIN-18)', async () => {
    await upsertDraft(db, 'u1', draft({ concluded_version: 1, dirty: 1 }));
    await upsertDraft(db, 'u2', draft({ concluded_version: 1, dirty: 1 }));
    await markDraftSaved(db, 'u1', 10, 1, 1);
    expect((await getDrafts(db, 'u2', 10))[0]).toMatchObject({ saved_version: 0, dirty: 1 });
  });
});

describe('purgeConfirmedDraftsOlderThan (TRAIN-23)', () => {
  const confirmed = { concluded_version: 1, saved_version: 1 };

  it('deletes confirmed drafts more than 7 days old and keeps the rest', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 1, workout_date: '2026-11-26', ...confirmed }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 2, workout_date: '2026-11-27', ...confirmed }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 3, workout_date: '2026-12-04', ...confirmed }));
    await purgeConfirmedDraftsOlderThan(db, 'u1', '2026-12-04');
    expect((await all('u1')).map((row) => row.exercise_id)).toEqual([2, 3]);
  });

  it('keeps old drafts whose conclusion is not confirmed (pending) or never concluded', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 1, workout_date: '2026-11-01', concluded_version: 2, saved_version: 1 }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 2, workout_date: '2026-11-01' }));
    await purgeConfirmedDraftsOlderThan(db, 'u1', '2026-12-04');
    expect((await all('u1')).map((row) => row.exercise_id)).toEqual([1, 2]);
  });

  it('keeps old drafts that still have a queue item, including attention', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 1, workout_date: '2026-11-01', ...confirmed }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 2, workout_date: '2026-11-01', ...confirmed }));
    await db.run(
      "INSERT INTO outbox (user_id, schedule_id, exercise_id, payload, version, status, next_attempt_at, enqueued_at) VALUES ('u1', 10, 1, '{}', 1, 'attention', 0, 0)",
    );
    await purgeConfirmedDraftsOlderThan(db, 'u1', '2026-12-04');
    expect((await all('u1')).map((row) => row.exercise_id)).toEqual([1]);
  });

  it('never deletes the drafts of another user', async () => {
    await upsertDraft(db, 'u1', draft({ workout_date: '2026-11-01', ...confirmed }));
    await upsertDraft(db, 'u2', draft({ workout_date: '2026-11-01', ...confirmed }));
    await purgeConfirmedDraftsOlderThan(db, 'u1', '2026-12-04');
    expect(await all('u1')).toHaveLength(0);
    expect(await all('u2')).toHaveLength(1);
  });
});

describe('deleteDraft (TRAIN-31)', () => {
  it('deletes only the draft of that exercise, schedule and user', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 1 }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 2 }));
    await upsertDraft(db, 'u1', draft({ schedule_id: 11, exercise_id: 1 }));
    await upsertDraft(db, 'u2', draft({ exercise_id: 1 }));

    await deleteDraft(db, 'u1', 10, 1);

    expect((await all('u1')).map((row) => [row.schedule_id, row.exercise_id])).toEqual([
      [10, 2],
      [11, 1],
    ]);
    expect(await all('u2')).toHaveLength(1);
  });
});

describe('concludedDraftCounts (DIARY-40)', () => {
  const queue = (user: string, exercise: number, schedule = 10) =>
    enqueue(db, user, { schedule_id: schedule, exercise_id: exercise, payload: '{}', now: 1 });

  it('counts nothing once everything was sent, or when the server refused it (DONE-02)', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 1, workout_date: '2026-12-07', concluded_version: 1 }));
    expect([...(await concludedDraftCounts(db, 'u1'))]).toEqual([]);

    await queue('u1', 1);
    await markAttention(db, 'u1', 10, 1, 409);
    expect([...(await concludedDraftCounts(db, 'u1'))]).toEqual([]);
  });

  it('counts the concluded exercises per date with records waiting, of that user only', async () => {
    await queue('u1', 1);
    await upsertDraft(db, 'u1', draft({ exercise_id: 1, workout_date: '2026-12-07', concluded_version: 1 }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 2, workout_date: '2026-12-07', concluded_version: 3 }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 3, workout_date: '2026-12-07', concluded_version: 0 }));
    await upsertDraft(db, 'u2', draft({ exercise_id: 4, workout_date: '2026-12-07', concluded_version: 1 }));
    expect([...(await concludedDraftCounts(db, 'u1'))]).toEqual([['2026-12-07', 2]]);
  });
});

describe('concludedDraftDates (UNSCH-05)', () => {
  it('returns the distinct dates of concluded drafts only, of that user only', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 1, workout_date: '2026-12-07', concluded_version: 1 }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 2, workout_date: '2026-12-07', concluded_version: 2 }));
    await upsertDraft(db, 'u1', draft({ schedule_id: 11, exercise_id: 1, workout_date: '2026-12-08', concluded_version: 0 }));
    await upsertDraft(db, 'u1', draft({ schedule_id: 12, exercise_id: 1, workout_date: '2026-12-09', concluded_version: 1 }));
    await upsertDraft(db, 'u2', draft({ workout_date: '2026-12-10', concluded_version: 1 }));
    expect((await concludedDraftDates(db, 'u1')).sort()).toEqual(['2026-12-07', '2026-12-09']);
    expect(await concludedDraftDates(db, 'u3')).toEqual([]);
  });
});

describe('deleteUnconcludedDraftsOnDate (UNSCH-08)', () => {
  it('deletes only unconcluded drafts of that date and user, keeping concluded, other dates and other users', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 1, concluded_version: 0 }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 2, concluded_version: 1 }));
    await upsertDraft(db, 'u1', draft({ schedule_id: 11, exercise_id: 1, workout_date: '2026-12-05', concluded_version: 0 }));
    await upsertDraft(db, 'u2', draft({ exercise_id: 1, concluded_version: 0 }));

    await deleteUnconcludedDraftsOnDate(db, 'u1', '2026-12-04');

    expect((await all('u1')).map((row) => [row.schedule_id, row.exercise_id])).toEqual([
      [10, 2],
      [11, 1],
    ]);
    expect(await all('u2')).toHaveLength(1);
  });
});

describe('skip_reason (PART-11)', () => {
  it('stores the reason of a skipped exercise, empty without one, and null for a normal draft', async () => {
    await upsertDraft(db, 'u1', draft({ exercise_id: 1, skip_reason: 'pain' }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 2, skip_reason: '' }));
    await upsertDraft(db, 'u1', draft({ exercise_id: 3, skip_reason: undefined }));

    expect((await getDrafts(db, 'u1', 10)).map((row) => row.skip_reason)).toEqual(['pain', '', null]);
  });
});

describe('partial-finish: skipped records waiting to be sent (SHOW-02)', () => {
  it('count for concluding the date on the device', async () => {
    for (const [exercise, reason] of [[1, null], [2, ''], [3, 'pain']] as const) {
      await enqueue(db, 'u1', { schedule_id: 10, exercise_id: exercise, payload: '{}', now: 1 });
      await upsertDraft(db, 'u1', draft({ exercise_id: exercise, workout_date: '2026-12-07', concluded_version: 1, skip_reason: reason }));
    }

    expect([...(await concludedDraftCounts(db, 'u1'))]).toEqual([['2026-12-07', 3]]);
  });
});
