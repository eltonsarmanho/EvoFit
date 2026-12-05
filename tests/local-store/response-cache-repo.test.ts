import { migrate } from '@/services/local-store/migrations';
import { deleteResponse, getResponse, putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let db: TestDb;
beforeEach(async () => {
  db = await createSqliteDb();
  await migrate(db);
});
afterEach(() => db.close());

describe('putResponse / getResponse (TRAIN-21, TRAIN-22)', () => {
  it('returns null when nothing is stored for the key', async () => {
    expect(await getResponse(db, 'u1', 'exercises:2026-12-04')).toBeNull();
  });

  it('returns { body, fetchedAt } for the stored key', async () => {
    await putResponse(db, 'u1', 'exercises:2026-12-04', { schedule_id: 10 }, 1_700_000_000_000);
    expect(await getResponse(db, 'u1', 'exercises:2026-12-04')).toEqual({
      body: { schedule_id: 10 },
      fetchedAt: 1_700_000_000_000,
    });
  });

  it('replaces the response of the same key and updates fetchedAt', async () => {
    await putResponse(db, 'u1', 'cycle-trainings', [{ cycle_id: 1 }], 1000);
    await putResponse(db, 'u1', 'cycle-trainings', [], 2000);
    expect(await getResponse(db, 'u1', 'cycle-trainings')).toEqual({ body: [], fetchedAt: 2000 });
    expect(await db.all('SELECT 1 FROM response_cache')).toHaveLength(1);
  });

  it('keeps different keys apart', async () => {
    await putResponse(db, 'u1', 'exercises:2026-12-04', { d: 4 }, 1);
    await putResponse(db, 'u1', 'exercises:2026-12-05', { d: 5 }, 2);
    expect((await getResponse(db, 'u1', 'exercises:2026-12-05'))?.body).toEqual({ d: 5 });
  });

  it('returns the body identical after the JSON round trip, with nulls, unicode and nesting', async () => {
    const body = {
      schedule_id: 10,
      training_type: 'Treino A - Peito e Tríceps',
      exercises: [{ id: 1, weight: null, urls: ['https://exemplo.test/v?a=1&b=2'], planned_reps: '10-20-30', nested: { ok: true } }],
      empty: [],
    };
    await putResponse(db, 'u1', 'exercises:2026-12-04', body, 5);
    expect((await getResponse(db, 'u1', 'exercises:2026-12-04'))?.body).toEqual(body);
  });

  it('never returns the response of another user', async () => {
    await putResponse(db, 'u1', 'cycle-trainings', { owner: 'u1' }, 1);
    await putResponse(db, 'u2', 'cycle-trainings', { owner: 'u2' }, 2);
    expect(await getResponse(db, 'u1', 'cycle-trainings')).toEqual({ body: { owner: 'u1' }, fetchedAt: 1 });
    expect(await getResponse(db, 'u2', 'cycle-trainings')).toEqual({ body: { owner: 'u2' }, fetchedAt: 2 });
    expect(await getResponse(db, 'u3', 'cycle-trainings')).toBeNull();
  });

  it('does not overwrite the response of another user with the same key', async () => {
    await putResponse(db, 'u1', 'cycle-trainings', { owner: 'u1' }, 1);
    await putResponse(db, 'u2', 'cycle-trainings', { owner: 'u2' }, 2);
    await putResponse(db, 'u2', 'cycle-trainings', { owner: 'u2b' }, 3);
    expect((await getResponse(db, 'u1', 'cycle-trainings'))?.body).toEqual({ owner: 'u1' });
  });
});

describe('deleteResponse (UNSCH-08)', () => {
  it('deletes only that key of that user', async () => {
    await putResponse(db, 'u1', 'exercises:2026-12-07', { a: 1 }, 1);
    await putResponse(db, 'u2', 'exercises:2026-12-07', { a: 2 }, 2);
    await putResponse(db, 'u1', 'exercises:2026-12-08', { a: 3 }, 3);
    await deleteResponse(db, 'u1', 'exercises:2026-12-07');
    expect(await getResponse(db, 'u1', 'exercises:2026-12-07')).toBeNull();
    expect((await getResponse(db, 'u2', 'exercises:2026-12-07'))?.body).toEqual({ a: 2 });
    expect((await getResponse(db, 'u1', 'exercises:2026-12-08'))?.body).toEqual({ a: 3 });
  });

  it('does not fail for a missing key', async () => {
    await expect(deleteResponse(db, 'u1', 'nothing')).resolves.toBeUndefined();
  });
});
