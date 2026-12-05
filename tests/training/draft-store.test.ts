import * as Haptics from 'expo-haptics';

import { draftStore, SAVE_ERROR, openWorkout, selectStatus, setLoad, stepLoad, toggleSet, closeWorkout } from '@/features/training/draft-store';
import type { DayExercise } from '@/services/endpoints/diary';
import * as draftsRepo from '@/services/local-store/drafts-repo';
import { getDrafts, upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn() }),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('@/services/local-store/drafts-repo', () => {
  const actual = jest.requireActual('@/services/local-store/drafts-repo');
  return { ...actual, upsertDraft: jest.fn(actual.upsertDraft) };
});

const upsertSpy = jest.mocked(draftsRepo.upsertDraft);
const impact = jest.mocked(Haptics.impactAsync);
const actualUpsert = jest.requireActual('@/services/local-store/drafts-repo').upsertDraft as typeof upsertDraft;

function exercise(overrides: Partial<DayExercise> = {}): DayExercise {
  return {
    id: 1,
    exercise_name: 'Supino',
    category: 'Peito',
    details: null,
    weight: '40-42.5-45kg',
    last_session_weight: null,
    last_session_date: null,
    planned_sets: 3,
    planned_reps: '12-10-8',
    urls: null,
    order: 1,
    ...overrides,
  };
}
const squat = exercise({ id: 2, exercise_name: 'Agachamento', weight: '60', planned_sets: 2, planned_reps: '10', order: 2 });

const workout = (userId = '7', scheduleId = 10) => ({
  userId,
  scheduleId,
  workoutDate: '2026-12-04',
  exercises: [exercise(), squat],
});

const item = (id: number) => draftStore.getState().items[id];

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  closeWorkout();
  upsertSpy.mockClear();
  upsertSpy.mockImplementation(actualUpsert);
  impact.mockReset();
  impact.mockResolvedValue(undefined);
});
afterEach(() => mockDb.close());

describe('open: prefill (TRAIN-06) and sets (TRAIN-05)', () => {
  it('starts every exercise from the server weight with unchecked sets', async () => {
    await openWorkout(workout());

    expect(item(1)).toMatchObject({ loads: ['40', '42.5', '45'], checked: [false, false, false] });
    expect(item(2)).toMatchObject({ loads: ['60'], checked: [false, false] });
    expect(selectStatus(draftStore.getState(), 1)).toBe('not_done');
  });
});

describe('TRAIN-16: every change reaches SQLite before the in-memory state changes', () => {
  it.each([
    ['setLoad', () => setLoad(1, 0, '50'), (loads: string[]) => loads[0] === '50'],
    ['stepLoad', () => stepLoad(1, 0, 2.5), (loads: string[]) => loads[0] === '42.5'],
  ])('%s', async (_name, act, changed) => {
    await openWorkout(workout());
    let memoryAtWrite: string[] | null = null;
    upsertSpy.mockImplementation(async (db, userId, row) => {
      memoryAtWrite = [...item(1).loads];
      await actualUpsert(db, userId, row);
    });

    await act();

    expect(memoryAtWrite).toEqual(['40', '42.5', '45']);
    expect(changed(item(1).loads)).toBe(true);
    const [row] = await getDrafts(mockDb, '7', 10);
    expect(changed(JSON.parse(row.loads))).toBe(true);
  });

  it('toggleSet: the check is written before the memory flips', async () => {
    await openWorkout(workout());
    let checkedAtWrite: boolean[] | null = null;
    upsertSpy.mockImplementation(async (db, userId, row) => {
      checkedAtWrite = [...item(1).checked];
      await actualUpsert(db, userId, row);
    });

    await toggleSet(1, 1);

    expect(checkedAtWrite).toEqual([false, false, false]);
    expect(item(1).checked).toEqual([false, true, false]);
    const rows = await getDrafts(mockDb, '7', 10);
    expect(JSON.parse(rows[0].checked)).toEqual([false, true, false]);
    expect(rows[0]).toMatchObject({ user_id: '7', workout_date: '2026-12-04', concluded_version: 0 });
  });

  it('toggling again unchecks it, and quick successive taps all land in order', async () => {
    await openWorkout(workout());

    await Promise.all([toggleSet(1, 0), toggleSet(1, 1), toggleSet(1, 1), toggleSet(1, 2)]);

    expect(item(1).checked).toEqual([true, false, true]);
    const [row] = await getDrafts(mockDb, '7', 10);
    expect(JSON.parse(row.checked)).toEqual([true, false, true]);
  });

  it('stepLoad stays within 0 and 999 (TRAIN-07)', async () => {
    await openWorkout(workout());
    await setLoad(1, 0, '998');
    await stepLoad(1, 0, 2.5);
    expect(item(1).loads[0]).toBe('999');
    await setLoad(1, 0, '1');
    await stepLoad(1, 0, -2.5);
    expect(item(1).loads[0]).toBe('0');
  });
});

describe('TRAIN-17: restore from the database over the server data', () => {
  it('uses stored loads, checks and conclusion state for the same schedule', async () => {
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 1,
      workout_date: '2026-12-04',
      loads: JSON.stringify(['50', '52.5', '55']),
      checked: JSON.stringify([true, true, false]),
      concluded_version: 2,
      saved_version: 2,
      dirty: 0,
      updated_at: 1,
    });

    await openWorkout(workout());

    expect(item(1)).toMatchObject({
      loads: ['50', '52.5', '55'],
      checked: [true, true, false],
      concludedVersion: 2,
      savedVersion: 2,
      dirty: false,
    });
    expect(selectStatus(draftStore.getState(), 1)).toBe('saved');
    expect(item(2).loads).toEqual(['60']);
  });

  it('shows a queued conclusion as pending', async () => {
    const version = await enqueue(mockDb, '7', { schedule_id: 10, exercise_id: 2, payload: '{}', now: 1 });
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 2,
      workout_date: '2026-12-04',
      loads: '["65"]',
      checked: '[true,true]',
      concluded_version: version,
      saved_version: 0,
      dirty: 0,
      updated_at: 1,
    });

    await openWorkout(workout());

    expect(selectStatus(draftStore.getState(), 2)).toBe('pending');
  });

  it('TRAIN-18: drafts of another user or another schedule are ignored', async () => {
    const other = { workout_date: '2026-12-04', loads: '["99","99","99"]', checked: '[true,true,true]', concluded_version: 1, saved_version: 1, dirty: 0, updated_at: 1 };
    await upsertDraft(mockDb, '8', { schedule_id: 10, exercise_id: 1, ...other });
    await upsertDraft(mockDb, '7', { schedule_id: 11, exercise_id: 1, ...other });

    await openWorkout(workout());

    expect(item(1)).toMatchObject({ loads: ['40', '42.5', '45'], checked: [false, false, false], concludedVersion: 0 });
  });

  it('a stored draft with the wrong shape falls back to the prefill', async () => {
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 1,
      workout_date: '2026-12-04',
      loads: '["99"]',
      checked: 'not json',
      concluded_version: 0,
      saved_version: 0,
      dirty: 0,
      updated_at: 1,
    });

    await openWorkout(workout());

    expect(item(1)).toMatchObject({ loads: ['40', '42.5', '45'], checked: [false, false, false] });
  });

  it('opening the same workout again keeps what the student already changed', async () => {
    await openWorkout(workout());
    await setLoad(1, 0, '70');

    await openWorkout(workout());

    expect(item(1).loads[0]).toBe('70');
  });
});

describe('TRAIN-09: haptic feedback on a set check', () => {
  it('fires one short impact', async () => {
    await openWorkout(workout());

    await toggleSet(1, 0);

    expect(impact).toHaveBeenCalledTimes(1);
    expect(impact).toHaveBeenCalledWith('light');
  });

  it.each([
    ['rejects', () => impact.mockRejectedValue(new Error('no haptics'))],
    ['throws', () => impact.mockImplementation(() => { throw new Error('no haptics'); })],
  ])('a haptic that %s does not stop the check', async (_name, arrange) => {
    arrange();
    await openWorkout(workout());

    await toggleSet(1, 0);

    expect(item(1).checked[0]).toBe(true);
    const [row] = await getDrafts(mockDb, '7', 10);
    expect(JSON.parse(row.checked)[0]).toBe(true);
  });
});

describe('TRAIN-19: write failure', () => {
  it('keeps the change in memory, sets saveError and queues nothing', async () => {
    await openWorkout(workout());
    upsertSpy.mockRejectedValue(new Error('disk full'));

    await toggleSet(1, 0);

    expect(SAVE_ERROR).toBe('Não foi possível guardar no aparelho. Não feche o app.');
    expect(draftStore.getState().saveError).toBe(SAVE_ERROR);
    expect(item(1).checked[0]).toBe(true);
    expect(await mockDb.all('SELECT * FROM outbox')).toEqual([]);
    expect(selectStatus(draftStore.getState(), 1)).toBe('not_done');
  });

  it('the next successful write clears the error', async () => {
    await openWorkout(workout());
    upsertSpy.mockRejectedValueOnce(new Error('disk full'));
    await toggleSet(1, 0);

    await toggleSet(1, 1);

    expect(draftStore.getState().saveError).toBeNull();
  });
});
