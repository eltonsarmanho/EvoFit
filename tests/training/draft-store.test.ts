import { act, renderHook } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { UNREAD_ERROR, selectSaveError,
  closeWorkout,
  concludeExercise,
  discardExercise,
  finishWorkout,
  releaseHeld,
  selectDone,
  selectSkipped,
  draftStore,
  openWorkout,
  refreshWorkout,
  retryExercise,
  SAVE_ERROR,
  selectAllSaved,
  selectStatus,
  setAllLoads,
  setLoad,
  toggleSet,
  unmarkExercise,
  selectConcluded,
  selectWorkoutConcluded,
  useExerciseDraft,
} from '@/features/training/draft-store';
import { AppApiError } from '@/services/api/errors';
import type { DayExercise } from '@/services/endpoints/diary';
import * as draftsRepo from '@/services/local-store/drafts-repo';
import { getDrafts, markDraftSaved, upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import type { OutboxRow } from '@/services/local-store/local-db';
import { enqueue, getOutboxItem, markAttention, markSending, remove } from '@/services/local-store/outbox-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;
const mockKick = jest.fn();
let mockOwner = true;
const mockDelete = jest.fn();

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: mockKick, exclusive: (task: (isCurrent: () => boolean) => unknown) => task(() => mockOwner) }),
}));
jest.mock('@/services/endpoints/diary', () => ({ deleteExecution: (...args: unknown[]) => mockDelete(...args) }));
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
  mockKick.mockReset();
  mockDelete.mockReset();
  mockDelete.mockResolvedValue(undefined);
  mockOwner = true;
  upsertSpy.mockImplementation(actualUpsert);
  impact.mockReset();
  impact.mockResolvedValue(undefined);
});
afterEach(() => mockDb.close());

describe('open: prefill (TRAIN-06) and sets (TRAIN-05)', () => {
  it('LOAD-03: an exercise never done starts empty, whatever the trainer default', async () => {
    await openWorkout({ ...workout(), exercises: [{ ...squat, recorded: null }] });

    expect(item(2).loads).toEqual(['', '']);
  });

  it('starts every exercise from the server weight with unchecked sets', async () => {
    await openWorkout(workout());

    expect(item(1)).toMatchObject({ loads: ['40', '42.5', '45'], checked: [false, false, false] });
    expect(item(2)).toMatchObject({ loads: ['60', '60'], checked: [false, false] });
    expect(selectStatus(draftStore.getState(), 1)).toBe('not_done');
  });
});

describe('TRAIN-16: every change reaches SQLite before the in-memory state changes', () => {
  it.each([
    ['setLoad', () => setLoad(1, 0, '50'), (loads: string[]) => loads[0] === '50'],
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
    expect(item(2).loads).toEqual(['60', '60']);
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

  it('SETROW-12: a stored draft with one load of an exercise that is not a pyramid shows it in every set', async () => {
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 2,
      workout_date: '2026-12-04',
      loads: '["70"]',
      checked: '[true,false]',
      concluded_version: 0,
      saved_version: 0,
      dirty: 0,
      updated_at: 1,
    });

    await openWorkout(workout());

    expect(item(2)).toMatchObject({ loads: ['70', '70'], checked: [true, false] });
  });

  it('SINGLE-09: a stored draft with different loads per set of an exercise that is not a pyramid shows the first in every set', async () => {
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 2,
      workout_date: '2026-12-04',
      loads: '["70","80"]',
      checked: '[false,false]',
      concluded_version: 0,
      saved_version: 0,
      dirty: 0,
      updated_at: 1,
    });

    await openWorkout(workout());

    expect(item(2).loads).toEqual(['70', '70']);
  });

  it('SINGLE-09: a server weight with a load per set of an exercise that is not a pyramid starts from the first', async () => {
    await openWorkout({ ...workout(), exercises: [exercise({ id: 3, planned_sets: 3, planned_reps: '10 a 12', weight: '10-20-30kg' })] });

    expect(item(3).loads).toEqual(['10', '10', '10']);
  });

  it('SINGLE-09: a pyramid keeps its own load per set', async () => {
    await openWorkout(workout());

    expect(item(1).loads).toEqual(['40', '42.5', '45']);
  });

  it('SINGLE-03: setAllLoads writes the same text in every set and saves it', async () => {
    await openWorkout(workout());

    await setAllLoads(2, '72,5');

    expect(item(2).loads).toEqual(['72,5', '72,5']);
    expect((await getDrafts(mockDb, '7', 10)).find((row) => row.exercise_id === 2)?.loads).toBe('["72,5","72,5"]');
  });

  it('SINGLE-03: the text of a concluded exercise marks it as changed', async () => {
    await openWorkout(workout());
    await toggleSet(2, 0);
    await concludeExercise(2);
    expect(item(2).dirty).toBe(false);

    await setAllLoads(2, '80');

    expect(item(2).dirty).toBe(true);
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

  it('an edit that could not be written stays in memory when the same workout is opened again', async () => {
    await openWorkout(workout());
    upsertSpy.mockRejectedValueOnce(new Error('disk full'));
    await setLoad(1, 0, '55');
    expect(await getDrafts(mockDb, '7', 10)).toEqual([]); // nothing reached SQLite

    await openWorkout(workout()); // e.g. a refetch re-delivers the server data

    expect(item(1).loads[0]).toBe('55');
    expect(draftStore.getState().saveError).toBe(SAVE_ERROR);
  });

  it('the next successful write clears the error', async () => {
    await openWorkout(workout());
    upsertSpy.mockRejectedValueOnce(new Error('disk full'));
    await toggleSet(1, 0);

    await toggleSet(1, 1);

    expect(draftStore.getState().saveError).toBeNull();
  });
});


const outboxRows = () => mockDb.all<OutboxRow>('SELECT * FROM outbox ORDER BY exercise_id');
const statusOf = (id: number) => selectStatus(draftStore.getState(), id);

/** What the engine does on a 2xx: confirm the version in the draft and drop the queue item. */
async function serverConfirms(exerciseId: number) {
  const row = (await getOutboxItem(mockDb, '7', 10, exerciseId))!;
  await markDraftSaved(mockDb, '7', 10, exerciseId, row.version);
  await remove(mockDb, '7', 10, exerciseId, row.version);
}

describe('TRAIN-12, TRAIN-13, TRAIN-24: conclude', () => {
  it('with an invalid load writes nothing, queues nothing and reports which entry is wrong (TRAIN-08)', async () => {
    await openWorkout(workout());
    await setLoad(1, 1, '1000');
    upsertSpy.mockClear();

    const result = await concludeExercise(1);

    expect(result).toEqual({ ok: false, reason: 'invalid', invalid: [1] });
    expect(upsertSpy).not.toHaveBeenCalled();
    expect(await outboxRows()).toEqual([]);
    expect(mockKick).not.toHaveBeenCalled();
    expect(item(1).concludedVersion).toBe(0);
  });

  it('with valid loads writes the draft and the queue item together and kicks the outbox', async () => {
    await openWorkout(workout());
    await setLoad(1, 1, '42,5');
    await toggleSet(1, 0);
    await toggleSet(1, 1);

    const result = await concludeExercise(1);

    expect(result).toEqual({ ok: true });
    const rows = await outboxRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ user_id: '7', schedule_id: 10, exercise_id: 1, version: 1, status: 'pending' });
    expect(JSON.parse(rows[0].payload)).toEqual({
      schedule_id: 10,
      exercise_id: 1,
      actual_weight: '40-42.5-45kg',
      sets_completed: 2,
      reps_completed: '12-10-8',
      notes: null,
    });
    const [draft] = await getDrafts(mockDb, '7', 10);
    expect(draft).toMatchObject({ concluded_version: 1, saved_version: 0, dirty: 0 });
    expect(JSON.parse(draft.loads)).toEqual(['40', '42.5', '45']);
    expect(item(1)).toMatchObject({ concludedVersion: 1, outbox: 'pending', dirty: false });
    expect(statusOf(1)).toBe('pending');
    expect(mockKick).toHaveBeenCalledTimes(1);
  });

  it('is atomic: when the draft write fails the queue item is rolled back and nothing is marked pending (TRAIN-19)', async () => {
    await openWorkout(workout());
    upsertSpy.mockRejectedValue(new Error('disk full'));

    const result = await concludeExercise(1);

    expect(result).toEqual({ ok: false, reason: 'save' });
    expect(await outboxRows()).toEqual([]);
    expect(draftStore.getState().saveError).toBe(SAVE_ERROR);
    expect(statusOf(1)).toBe('not_done');
    expect(mockKick).not.toHaveBeenCalled();
  });

  it('concluding twice without a change keeps a single queue item for the key, with a newer version (TRAIN-24)', async () => {
    await openWorkout(workout());

    await concludeExercise(1);
    await concludeExercise(1);

    const rows = await outboxRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].version).toBe(2);
    expect(item(1).concludedVersion).toBe(2);
  });
});

describe('TRAIN-15: editing a saved exercise', () => {
  it('takes it out of saved, and concluding again queues the new version', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await serverConfirms(1);
    await refreshWorkout();
    expect(statusOf(1)).toBe('saved');

    await setLoad(1, 0, '60');

    expect(item(1).dirty).toBe(true);
    expect(statusOf(1)).toBe('not_done');
    expect((await getDrafts(mockDb, '7', 10))[0].dirty).toBe(1);

    await concludeExercise(1);

    expect(item(1).dirty).toBe(false);
    expect((await getDrafts(mockDb, '7', 10))[0].dirty).toBe(0); // stored, not only in memory
    expect(statusOf(1)).toBe('pending');
    const rows = await outboxRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('pending');
    expect(JSON.parse(rows[0].payload).actual_weight).toBe('60-42.5-45kg');
  });

  it('an edit made while the conclusion is still queued survives the server confirmation of that conclusion', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await toggleSet(1, 2);
    expect(statusOf(1)).toBe('pending');

    await serverConfirms(1);
    await refreshWorkout();

    expect(item(1)).toMatchObject({ savedVersion: 1, dirty: true, outbox: null });
    expect(statusOf(1)).not.toBe('saved');
    expect((await getDrafts(mockDb, '7', 10))[0].dirty).toBe(1);
  });
});

describe('TRAIN-30: retry', () => {
  async function attention() {
    await openWorkout(workout());
    await concludeExercise(1);
    await markSending(mockDb, '7', 10, 1);
    await markAttention(mockDb, '7', 10, 1, 422);
    await refreshWorkout();
    mockKick.mockClear();
  }

  it('sends an attention item back to pending and wakes the outbox', async () => {
    await attention();
    expect(statusOf(1)).toBe('attention');

    expect(await retryExercise(1)).toBe(true);

    expect(statusOf(1)).toBe('pending');
    expect((await outboxRows())[0]).toMatchObject({ status: 'pending', attempts: 0 });
    expect(mockKick).toHaveBeenCalledTimes(1);
  });

  it('does nothing for an exercise that is not in attention', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    mockKick.mockClear();

    expect(await retryExercise(1)).toBe(false);

    expect(mockKick).not.toHaveBeenCalled();
  });
});

describe('TRAIN-31: discard', () => {
  it('deletes the queue item and the draft of that exercise only, leaving it not done', async () => {
    await openWorkout(workout());
    await setLoad(1, 0, '70');
    await concludeExercise(1);
    await toggleSet(2, 0);
    await markSending(mockDb, '7', 10, 1);
    await markAttention(mockDb, '7', 10, 1, 400);
    await refreshWorkout();

    expect(await discardExercise(1)).toBe(true);

    expect(await outboxRows()).toEqual([]);
    expect((await getDrafts(mockDb, '7', 10)).map((row) => row.exercise_id)).toEqual([2]);
    expect(statusOf(1)).toBe('not_done');
    expect(item(1)).toMatchObject({ loads: ['40', '42.5', '45'], concludedVersion: 0, outbox: null });
    expect(item(2).checked[0]).toBe(true);
  });

  it('refuses to discard an item that is not in attention', async () => {
    await openWorkout(workout());
    await concludeExercise(1);

    expect(await discardExercise(1)).toBe(false);

    expect(await outboxRows()).toHaveLength(1);
  });
});

describe('TRAIN-14: allSaved', () => {
  it('is true only when every exercise is saved on the server', async () => {
    await openWorkout(workout());
    expect(selectAllSaved(draftStore.getState())).toBe(false);
    await concludeExercise(1);
    await concludeExercise(2, true);
    await serverConfirms(1);
    await refreshWorkout();
    expect(selectAllSaved(draftStore.getState())).toBe(false);
    await serverConfirms(2);
    await refreshWorkout();
    expect(statusOf(1)).toBe('saved');
    expect(selectAllSaved(draftStore.getState())).toBe(true);
  });

  it('is false when no workout is open', () => {
    expect(selectAllSaved(draftStore.getState())).toBe(false);
  });
});

describe('useExerciseDraft', () => {
  it('exposes the exercise state and actions bound to its id', async () => {
    await openWorkout(workout());
    const { result } = await renderHook(() => useExerciseDraft(2));
    expect(result.current).toMatchObject({ loads: ['60', '60'], checked: [false, false], status: 'not_done', saveError: null });

    await act(async () => {
      await result.current.toggleSet(1);
    });
    expect(result.current.checked).toEqual([false, true]);

    let concluded: unknown;
    await act(async () => {
      concluded = await result.current.conclude();
    });
    expect(concluded).toEqual({ ok: true });
    expect(result.current.status).toBe('pending');
  });

  it('SINGLE-03: setAllLoads of the hook writes the text in every set of the exercise', async () => {
    await openWorkout(workout());
    const { result } = await renderHook(() => useExerciseDraft(2));

    await act(async () => {
      await result.current.setAllLoads('70');
    });

    expect(result.current.loads).toEqual(['70', '70']);
  });
});

describe('TOG-09: exercises recorded on the server', () => {
  const recorded = { ...squat, recorded: { actual_weight: '55', sets_completed: 1 } };

  it('shows as concluded and saved, with the recorded load and sets', async () => {
    await openWorkout({ ...workout(), exercises: [exercise(), recorded] });

    expect(selectStatus(draftStore.getState(), 2)).toBe('saved');
    expect(item(2).loads).toEqual(['55', '55']);
    expect(item(2).checked).toEqual([true, false]);
    expect(selectConcluded(draftStore.getState(), 1)).toBe(false);
  });

  it('a newer read of the day concludes an exercise left untouched', async () => {
    await openWorkout(workout());
    await openWorkout({ ...workout(), exercises: [exercise(), recorded] });

    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
  });
});

describe('TOG-03 to TOG-06: unmarking', () => {
  const sent = async (id: number) => {
    await concludeExercise(id);
    const row = await getOutboxItem(mockDb, '7', 10, id);
    await draftsRepo.markDraftTried(mockDb, '7', 10, id);
    await markDraftSaved(mockDb, '7', 10, id, row!.version);
    await remove(mockDb, '7', 10, id, row!.version);
    await refreshWorkout();
  };

  it('TOG-03: a record never sent only leaves the queue, loads kept, without asking the server', async () => {
    await openWorkout(workout());
    await setLoad(2, 0, '62');
    await setLoad(2, 1, '62');
    await concludeExercise(2);

    expect(await unmarkExercise(2)).toEqual({ ok: true });

    expect(mockDelete).not.toHaveBeenCalled();
    expect(await getOutboxItem(mockDb, '7', 10, 2)).toBeNull();
    expect(selectConcluded(draftStore.getState(), 2)).toBe(false);
    expect(item(2).loads).toEqual(['62', '62']);
  });

  it('TOG-04: a sent record is removed on the server first', async () => {
    await openWorkout(workout());
    await sent(2);

    expect(await unmarkExercise(2)).toEqual({ ok: true });

    expect(mockDelete).toHaveBeenCalledWith(10, 2);
    expect(selectConcluded(draftStore.getState(), 2)).toBe(false);
    expect(selectStatus(draftStore.getState(), 2)).toBe('not_done');
  });

  it('TOG-04: a send that was tried and not confirmed also asks the server', async () => {
    await openWorkout(workout());
    await concludeExercise(2);
    await draftsRepo.markDraftTried(mockDb, '7', 10, 2);

    await unmarkExercise(2);

    expect(mockDelete).toHaveBeenCalledWith(10, 2);
    expect(await getOutboxItem(mockDb, '7', 10, 2)).toBeNull();
  });

  it.each([
    [new AppApiError('network'), 'offline'],
    [new AppApiError('http', { status: 500 }), 'failed'],
    [new AppApiError('http', { status: 409 }), 'concluded'],
  ])('TOG-05, TOG-06: %s keeps the exercise concluded (%s)', async (error, reason) => {
    await openWorkout(workout());
    await sent(2);
    mockDelete.mockRejectedValue(error);

    expect(await unmarkExercise(2)).toEqual({ ok: false, reason });

    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
    expect(selectStatus(draftStore.getState(), 2)).toBe('saved');
    expect(draftStore.getState().removing).toEqual([]);
  });

  it('ignores a second tap while the removal runs', async () => {
    await openWorkout(workout());
    await sent(2);
    let release = () => {};
    mockDelete.mockImplementation(() => new Promise<void>((resolve) => (release = resolve)));

    const first = unmarkExercise(2);
    expect(await unmarkExercise(2)).toEqual({ ok: false, reason: 'ignored' });
    while (mockDelete.mock.calls.length === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    release();

    expect(await first).toEqual({ ok: true });
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it('writes nothing when another student took the queue meanwhile', async () => {
    await openWorkout(workout());
    await sent(2);
    mockOwner = false;

    expect(await unmarkExercise(2)).toEqual({ ok: false, reason: 'ignored' });

    expect((await getDrafts(mockDb, '7', 10)).find((row) => row.exercise_id === 2)?.concluded_version).toBe(1);
  });

  it('stays unconcluded after reopening, even with a day copy that still tells the record', async () => {
    const recorded = { ...squat, recorded: { actual_weight: '55', sets_completed: 1 } };
    await openWorkout({ ...workout(), exercises: [exercise(), recorded] });

    await unmarkExercise(2);
    closeWorkout();
    await openWorkout({ ...workout(), exercises: [exercise(), recorded] });

    expect(mockDelete).toHaveBeenCalledWith(10, 2);
    expect(selectConcluded(draftStore.getState(), 2)).toBe(false);
  });

  it('TOG-13: with every exercise concluded nothing is unmarked', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await concludeExercise(2, true);

    expect(selectWorkoutConcluded(draftStore.getState())).toBe(true);
    expect(await unmarkExercise(2)).toEqual({ ok: false, reason: 'ignored' });
    expect(await getOutboxItem(mockDb, '7', 10, 2)).not.toBeNull();
  });
});

describe('TOG-10 to TOG-12: the last exercise asks first', () => {
  it('writes and queues nothing until it is confirmed', async () => {
    await openWorkout(workout());
    await concludeExercise(1);

    expect(await concludeExercise(2)).toEqual({ ok: false, reason: 'confirm', total: 2 });

    expect(await getOutboxItem(mockDb, '7', 10, 2)).toBeNull();
    expect(selectConcluded(draftStore.getState(), 2)).toBe(false);
    expect((await getDrafts(mockDb, '7', 10)).find((row) => row.exercise_id === 2)).toBeUndefined();
  });

  it('TOG-11: confirmed, it is concluded and queued', async () => {
    await openWorkout(workout());
    await concludeExercise(1);

    expect(await concludeExercise(2, true)).toEqual({ ok: true });

    expect(await getOutboxItem(mockDb, '7', 10, 2)).not.toBeNull();
    expect(selectWorkoutConcluded(draftStore.getState())).toBe(true);
  });

  it('asks for a workout of one exercise', async () => {
    await openWorkout({ ...workout(), exercises: [squat] });

    expect(await concludeExercise(2)).toEqual({ ok: false, reason: 'confirm', total: 1 });
  });

  it('two quick taps on the last two still ask once', async () => {
    await openWorkout(workout());

    const results = await Promise.all([concludeExercise(1), concludeExercise(2)]);

    expect(results).toEqual([{ ok: true }, { ok: false, reason: 'confirm', total: 2 }]);
  });

  it('saving a change of a concluded exercise does not ask', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await concludeExercise(2, true);
    await setLoad(2, 0, '70');

    expect(await concludeExercise(2)).toEqual({ ok: true });
  });
});

describe('TOG-09, TOG-10: what the server has, even over an older local draft', () => {
  const recorded = { ...squat, recorded: { actual_weight: '55', sets_completed: 1 } };
  const gone = { ...squat, recorded: null };
  const later = () => Date.now() + 1000;
  const open = (second: DayExercise, readAt: number) => openWorkout({ ...workout(), exercises: [exercise(), second], readAt });

  it('a record newer than an untouched-looking draft concludes it, and the other one then asks', async () => {
    await open(gone, 0);
    await toggleSet(2, 0);
    closeWorkout();

    await open(recorded, later());

    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
    expect(item(2).loads).toEqual(['55', '55']);
    expect(await concludeExercise(1)).toEqual({ ok: false, reason: 'confirm', total: 2 });
  });

  it('a read older than the draft changes nothing', async () => {
    await open(gone, 0);
    await toggleSet(2, 0);
    closeWorkout();

    await open(recorded, 1);

    expect(selectConcluded(draftStore.getState(), 2)).toBe(false);
  });

  it('a record removed elsewhere is not concluded any more, in memory and on the device', async () => {
    await open(gone, 0);
    await concludeExercise(2);
    await markDraftSaved(mockDb, '7', 10, 2, 1, Date.now());
    await remove(mockDb, '7', 10, 2, 1);
    await refreshWorkout();

    await open(gone, later());

    expect(selectConcluded(draftStore.getState(), 2)).toBe(false);
    expect((await getDrafts(mockDb, '7', 10)).find((row) => row.exercise_id === 2)).toMatchObject({ concluded_version: 0, saved_version: 0 });
  });

  it('a read taken before the server confirmed does not unmark', async () => {
    await open(gone, 0);
    await concludeExercise(2);
    const readAt = Date.now() + 1;
    await markDraftSaved(mockDb, '7', 10, 2, 1, readAt + 1000);
    await remove(mockDb, '7', 10, 2, 1);
    closeWorkout();

    await open(gone, readAt);

    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
  });

  it('an exercise removed from the training no longer counts', async () => {
    await open(gone, 0);

    await openWorkout({ ...workout(), exercises: [exercise()], readAt: later() });

    expect(await concludeExercise(1)).toEqual({ ok: false, reason: 'confirm', total: 1 });
  });

  it('asks while the only other one is still being unmarked', async () => {
    await open(recorded, later());
    let release = () => {};
    mockDelete.mockImplementation(() => new Promise<void>((resolve) => (release = resolve)));
    const removal = unmarkExercise(2);

    expect(await concludeExercise(1)).toEqual({ ok: false, reason: 'confirm', total: 2 });

    while (mockDelete.mock.calls.length === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    release();
    await removal;
  });

  it('discarding a refused change keeps the exercise the server already has', async () => {
    await open(recorded, later());
    await setLoad(2, 0, '70');
    await concludeExercise(2);
    await markAttention(mockDb, '7', 10, 2, 422);
    await refreshWorkout();

    await discardExercise(2);

    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
    expect(item(2).loads).toEqual(['55', '55']);
    expect(await concludeExercise(1)).toEqual({ ok: false, reason: 'confirm', total: 2 });
  });

  it('after unmarking, the draft keeps nothing saved and a refused record is neither counted as concluded workout', async () => {
    await open(recorded, later());

    await unmarkExercise(2);

    expect((await getDrafts(mockDb, '7', 10)).find((row) => row.exercise_id === 2)).toMatchObject({
      concluded_version: 0,
      saved_version: 0,
      tried: 0,
    });
    await concludeExercise(1);
    await concludeExercise(2, true);
    await markAttention(mockDb, '7', 10, 2, 422);
    await refreshWorkout();
    expect(selectWorkoutConcluded(draftStore.getState())).toBe(false);
  });
});

describe('TOG-09: what a read may not change', () => {
  const gone = { ...squat, recorded: null };
  const later = () => Date.now() + 1000;
  const open = (second: DayExercise, readAt: number) => openWorkout({ ...workout(), exercises: [exercise(), second], readAt });

  it('never unmarks an exercise still waiting to be sent', async () => {
    await open(gone, 0);
    await concludeExercise(2);

    await open(gone, later());
    closeWorkout();
    await open(gone, later());

    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
    expect(await getOutboxItem(mockDb, '7', 10, 2)).not.toBeNull();

    // Once sent, the draft is still the concluded one.
    await markDraftSaved(mockDb, '7', 10, 2, 1, Date.now());
    await remove(mockDb, '7', 10, 2, 1);
    await refreshWorkout();
    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
  });

  it('a send confirmed while the workout opens is not unmarked by the older read', async () => {
    await open(gone, 0);
    await concludeExercise(2);
    closeWorkout();
    const readAt = Date.now() + 1;
    const all = mockDb.all.bind(mockDb);
    let confirmed = false;
    const spy = jest.spyOn(mockDb, 'all').mockImplementation((async (...args: Parameters<typeof all>) => {
      const rows = await all(...args);
      if (!confirmed) {
        confirmed = true;
        await markDraftSaved(mockDb, '7', 10, 2, 1, readAt + 1000);
        await remove(mockDb, '7', 10, 2, 1);
      }
      return rows;
    }) as typeof mockDb.all);

    await open(gone, readAt);
    spy.mockRestore();

    expect(confirmed).toBe(true);
    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
  });

  it('after a discard, a stored copy read before it does not unmark', async () => {
    const readAt = Date.now() - 1000;
    await open(gone, 0);
    await concludeExercise(2);
    await markDraftSaved(mockDb, '7', 10, 2, 1, Date.now());
    await remove(mockDb, '7', 10, 2, 1);
    await setLoad(2, 0, '70');
    await concludeExercise(2);
    await markAttention(mockDb, '7', 10, 2, 422);
    await refreshWorkout();
    await discardExercise(2);

    await open(gone, readAt);

    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
    expect(await concludeExercise(1)).toEqual({ ok: false, reason: 'confirm', total: 2 });
  });

  it('after a discard nothing is saved before the read, even after ticking a set', async () => {
    await open(gone, 0);
    await concludeExercise(2);
    await markDraftSaved(mockDb, '7', 10, 2, 1, Date.now());
    await remove(mockDb, '7', 10, 2, 1);
    await setLoad(2, 0, '70');
    await concludeExercise(2);
    await markAttention(mockDb, '7', 10, 2, 422);
    await refreshWorkout();
    await discardExercise(2);
    const readAt = Date.now() + 1000;

    await toggleSet(2, 0);

    expect(await concludeExercise(2)).toEqual({ ok: false, reason: 'save' });
    expect(draftStore.getState().saveError).toBe(UNREAD_ERROR);
    expect(await getOutboxItem(mockDb, '7', 10, 2)).toBeNull();

    // Reopened without a read, it is still waiting.
    closeWorkout();
    await open(gone, 0);
    expect(await concludeExercise(2)).toEqual({ ok: false, reason: 'save' });

    await open({ ...squat, recorded: { actual_weight: '60', sets_completed: 1 } }, readAt);

    expect(item(2).loads).toEqual(['60', '60']);
    expect(await concludeExercise(2)).toEqual({ ok: true });
  });

  it('after a discard shows no guessed values, and the next read brings the ones of the server', async () => {
    await open({ ...gone, last_session_weight: '45' }, 0);
    await concludeExercise(2);
    await markDraftSaved(mockDb, '7', 10, 2, 1, Date.now());
    await remove(mockDb, '7', 10, 2, 1);
    await setLoad(2, 0, '70');
    await concludeExercise(2);
    await markAttention(mockDb, '7', 10, 2, 422);
    await refreshWorkout();

    await discardExercise(2);

    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
    expect(item(2).loads).toEqual(['', '']);

    await open({ ...squat, recorded: { actual_weight: '60', sets_completed: 1 } }, later());

    expect(item(2).loads).toEqual(['60', '60']);
    expect(item(2).checked).toEqual([true, false]);
  });
});

describe('TOG-09: the wait after a discard ends', () => {
  const gone = { ...squat, recorded: null };
  const open = (second: DayExercise, readAt: number) => openWorkout({ ...workout(), exercises: [exercise(), second], readAt });
  const discarded = async () => {
    await open(gone, 0);
    await concludeExercise(2);
    await markDraftSaved(mockDb, '7', 10, 2, 1, Date.now());
    await remove(mockDb, '7', 10, 2, 1);
    await setLoad(2, 0, '70');
    await concludeExercise(2);
    await markAttention(mockDb, '7', 10, 2, 422);
    await refreshWorkout();
    await discardExercise(2);
    await concludeExercise(2);
  };

  it('says why only on the card that waits, and stops once the day is read', async () => {
    await discarded();
    expect(selectSaveError(draftStore.getState(), 2)).toBe(UNREAD_ERROR);
    // Through the hook the cards use.
    const waiting = await renderHook(() => useExerciseDraft(2));
    const other = await renderHook(() => useExerciseDraft(1));
    expect(waiting.result.current.saveError).toBe(UNREAD_ERROR);
    expect(other.result.current.saveError).toBeNull();

    await open({ ...squat, recorded: { actual_weight: '60', sets_completed: 1 } }, Date.now() + 1000);

    expect(selectSaveError(draftStore.getState(), 2)).toBeNull();
  });

  it('a newer read without the record releases it', async () => {
    await discarded();

    await open(gone, Date.now() + 1000);

    expect((await concludeExercise(2, true)).ok).toBe(true);
  });

  it('"Desmarcar" ends it', async () => {
    await discarded();

    await unmarkExercise(2);

    expect((await concludeExercise(2, true)).ok).toBe(true);
  });
});

describe('partial-finish: ending the workout with pending exercises', () => {
  const row = exercise({ id: 3, exercise_name: 'Remada', weight: '30', planned_sets: 1, planned_reps: '10', order: 3 });
  const three = () => ({ ...workout(), exercises: [exercise(), squat, row] });
  const queued = async (id: number) => JSON.parse((await getOutboxItem(mockDb, '7', 10, id))?.payload ?? 'null');

  it('PART-06: queues a skipped record for each pending one and leaves the done one as it was', async () => {
    await openWorkout(three());
    await concludeExercise(1);
    const done = await queued(1);

    await act(async () => expect(await finishWorkout({ 2: 'pain' })).toEqual({ ok: true, skipped: 2 }));

    expect(await queued(1)).toEqual(done);
    expect(await queued(2)).toEqual({
      schedule_id: 10,
      exercise_id: 2,
      actual_weight: '',
      sets_completed: 0,
      reps_completed: null,
      notes: null,
      status: 'skipped',
      skip_reason: 'pain',
    });
    expect((await queued(3)).skip_reason).toBeNull();
    const rows = await getDrafts(mockDb, '7', 10);
    expect(rows.map((draft) => draft.skip_reason)).toEqual([null, 'pain', '']);
    expect(selectSkipped(draftStore.getState(), 2)).toBe('pain');
    expect(selectSkipped(draftStore.getState(), 3)).toBe('');
    expect([1, 2, 3].map((id) => selectDone(draftStore.getState(), id))).toEqual([true, false, false]);
    expect(selectWorkoutConcluded(draftStore.getState())).toBe(true);
    expect(mockKick).toHaveBeenCalled();
  });

  it('PART-06: ticked sets of a skipped exercise are not stored', async () => {
    await openWorkout(three());
    await toggleSet(2, 0);

    await finishWorkout();

    expect(item(2).checked).toEqual([false, false]);
    expect((await queued(2)).sets_completed).toBe(0);
  });

  it('PART-09: the conclusion that would end the workout is held, not written', async () => {
    await openWorkout(three());
    await concludeExercise(1);
    await concludeExercise(2);

    expect(await concludeExercise(3)).toEqual({ ok: false, reason: 'confirm', total: 3 });

    expect(draftStore.getState().held).toBe(3);
    expect(selectDone(draftStore.getState(), 3)).toBe(true);
    expect(selectWorkoutConcluded(draftStore.getState())).toBe(false);
    expect(await getOutboxItem(mockDb, '7', 10, 3)).toBeNull();
  });

  it('PART-08: the confirmation writes the held conclusion as done, with nothing skipped', async () => {
    await openWorkout(three());
    await concludeExercise(1);
    await concludeExercise(2);
    await concludeExercise(3);

    expect(await finishWorkout()).toEqual({ ok: true, skipped: 0 });

    expect((await queued(3)).actual_weight).toBe('30');
    expect((await queued(3)).status).toBeUndefined();
    expect(draftStore.getState().held).toBeNull();
    expect(selectWorkoutConcluded(draftStore.getState())).toBe(true);
  });

  it('PART-09: releasing the held one ("Desmarcar") leaves it pending and writes nothing', async () => {
    await openWorkout(three());
    await concludeExercise(1);
    await concludeExercise(2);
    await concludeExercise(3);

    await releaseHeld();

    expect(selectDone(draftStore.getState(), 3)).toBe(false);
    expect(await getOutboxItem(mockDb, '7', 10, 3)).toBeNull();
  });

  it('writes nothing when one of the records cannot be written', async () => {
    await openWorkout(three());
    upsertSpy.mockImplementationOnce(actualUpsert).mockRejectedValueOnce(new Error('disk full'));

    expect(await finishWorkout()).toEqual({ ok: false, reason: 'save' });

    expect(await getOutboxItem(mockDb, '7', 10, 1)).toBeNull();
    expect(await getDrafts(mockDb, '7', 10)).toEqual([]);
    expect(selectWorkoutConcluded(draftStore.getState())).toBe(false);
    expect(draftStore.getState().saveError).toBe(SAVE_ERROR);
  });

  it('refuses while a record of the workout needs attention', async () => {
    await openWorkout(three());
    await concludeExercise(1);
    await markSending(mockDb, '7', 10, 1);
    await markAttention(mockDb, '7', 10, 1, 422);
    await refreshWorkout();

    expect(await finishWorkout()).toEqual({ ok: false, reason: 'attention' });
    expect(await getOutboxItem(mockDb, '7', 10, 2)).toBeNull();
  });

  it('PART-10: a skipped exercise cannot be edited', async () => {
    await openWorkout(three());
    await finishWorkout();

    await setLoad(2, 0, '80');
    await toggleSet(2, 0);

    expect(item(2)).toMatchObject({ loads: ['60', '60'], checked: [false, false] });
  });

  it('PART-10: a record the server marks as skipped opens as skipped, with its reason', async () => {
    await openWorkout({
      ...workout(),
      exercises: [{ ...squat, recorded: { actual_weight: '', sets_completed: 0, status: 'skipped', skip_reason: 'no_time' } }],
    });

    expect(selectSkipped(draftStore.getState(), 2)).toBe('no_time');
    expect(selectDone(draftStore.getState(), 2)).toBe(false);
    expect(selectStatus(draftStore.getState(), 2)).toBe('saved');
  });
});

describe('partial-finish: what a newer read and a closed screen do', () => {
  const skippedRecord = { actual_weight: '', sets_completed: 0, status: 'skipped', skip_reason: 'pain' };
  const doneRecord = { actual_weight: '60', sets_completed: 2, status: 'done' };
  const day = (recorded: DayExercise['recorded'], readAt = 0) => ({
    ...workout(),
    exercises: [exercise(), { ...squat, recorded }],
    readAt,
  });
  const later = () => Date.now() + 60_000;

  /** A skipped record of exercise 2, confirmed by the server. */
  async function skippedAndSent() {
    await openWorkout(day(null));
    await finishWorkout({ 2: 'no_time' });
    for (const id of [1, 2]) {
      await markDraftSaved(mockDb, '7', 10, id, 1, Date.now());
      await markSending(mockDb, '7', 10, id);
      await remove(mockDb, '7', 10, id, 1);
    }
    await refreshWorkout();
  }

  it.each(['with the screen open', 'opening it again'])('a done record on the server replaces the skip, %s', async (when) => {
    await skippedAndSent();
    if (when === 'opening it again') closeWorkout();

    await openWorkout(day(doneRecord, later()));

    expect(selectSkipped(draftStore.getState(), 2)).toBeNull();
    expect(selectDone(draftStore.getState(), 2)).toBe(true);
    expect(item(2).checked).toEqual([true, true]);
  });

  it('a record the server removed is not skipped any more', async () => {
    await skippedAndSent();

    await openWorkout(day(null, later()));

    expect(selectSkipped(draftStore.getState(), 2)).toBeNull();
    expect(selectConcluded(draftStore.getState(), 2)).toBe(false);
  });

  it('PART-09: the held conclusion survives leaving the screen, so a done exercise is not saved as skipped', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await toggleSet(2, 0);
    await toggleSet(2, 1);
    await concludeExercise(2);
    closeWorkout();

    await openWorkout(workout());

    expect(draftStore.getState().held).toBe(2);
    await finishWorkout();
    expect(JSON.parse((await getOutboxItem(mockDb, '7', 10, 2))?.payload ?? 'null')).toMatchObject({ sets_completed: 2 });
    expect(selectSkipped(draftStore.getState(), 2)).toBeNull();
  });

  it('PART-09: the day read again keeps the held conclusion', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await concludeExercise(2);

    await openWorkout(workout());

    expect(draftStore.getState().held).toBe(2);
  });

  it('PART-09: a released one does not come back', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await concludeExercise(2);
    await releaseHeld();
    closeWorkout();

    await openWorkout(workout());

    expect(draftStore.getState().held).toBeNull();
  });

  it('PART-10: nothing stays held once the server has the record', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await concludeExercise(2);

    await openWorkout(day(doneRecord, later()));

    expect(draftStore.getState().held).toBeNull();
    expect(selectConcluded(draftStore.getState(), 2)).toBe(true);
  });

  it('PART-06: an unread draft stops the end of the workout and nothing is written', async () => {
    await openWorkout(workout());
    draftStore.setState((state) => ({ items: { ...state.items, 2: { ...state.items[2], unread: 1 } } }));

    expect(await finishWorkout()).toEqual({ ok: false, reason: 'save' });

    expect(await getOutboxItem(mockDb, '7', 10, 1)).toBeNull();
    expect(draftStore.getState().saveError).toBe(UNREAD_ERROR);
  });

  it('PART-09: a held load that became invalid stops the end of the workout', async () => {
    await openWorkout(workout());
    await concludeExercise(1);
    await concludeExercise(2);
    await setLoad(2, 0, 'abc');

    expect(await finishWorkout()).toEqual({ ok: false, reason: 'invalid', exerciseId: 2 });
    expect(await getOutboxItem(mockDb, '7', 10, 2)).toBeNull();
  });
});

describe('partial-finish: a skip that was taken back leaves nothing behind', () => {
  const row = exercise({ id: 3, exercise_name: 'Remada', weight: '30', planned_sets: 1, planned_reps: '10', order: 3 });
  const three = () => ({ ...workout(), exercises: [exercise(), squat, row] });
  const later = () => Date.now() + 60_000;
  const skipped = { actual_weight: '', sets_completed: 0, status: 'skipped', skip_reason: 'pain' };
  const withRecord = (recorded: DayExercise['recorded'], readAt: number) => ({
    ...workout(),
    exercises: [exercise(), { ...squat, recorded }],
    readAt,
  });

  async function refuse(id: number) {
    await markSending(mockDb, '7', 10, id);
    await markAttention(mockDb, '7', 10, id, 422);
    await refreshWorkout();
  }

  it('an unmarked skipped exercise takes ticks again and is sent as done with them', async () => {
    await openWorkout(three());
    await finishWorkout({ 2: 'pain' });
    await refuse(3);
    await discardExercise(3);

    expect(await unmarkExercise(2)).toEqual({ ok: true });
    await toggleSet(2, 0);
    expect(item(2).checked).toEqual([true, false]);
    await concludeExercise(2);

    const payload = JSON.parse((await getOutboxItem(mockDb, '7', 10, 2))?.payload ?? 'null');
    expect(payload).toMatchObject({ sets_completed: 1 });
    expect(payload.status).toBeUndefined();
    expect((await getDrafts(mockDb, '7', 10)).find((draft) => draft.exercise_id === 2)?.skip_reason).toBeNull();
    expect(selectSkipped(draftStore.getState(), 2)).toBeNull();
  });

  it('a skip the server removed is erased from the stored draft, so an older copy of the day does not lock it', async () => {
    await openWorkout(withRecord(skipped, later()));
    await toggleSet(1, 0); // something stored for the day
    closeWorkout();
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 2,
      workout_date: '2026-12-04',
      loads: '["60","60"]',
      checked: '[false,false]',
      concluded_version: 1,
      saved_version: 1,
      dirty: 0,
      updated_at: 1,
      skip_reason: 'pain',
    });

    await openWorkout(withRecord(null, later()));
    expect(item(2).skipReason).toBeNull();
    closeWorkout();
    await openWorkout({ ...workout(), exercises: [exercise(), squat] });
    await toggleSet(2, 0);

    expect((await getDrafts(mockDb, '7', 10)).find((draft) => draft.exercise_id === 2)?.skip_reason).toBeNull();
    expect(item(2).checked).toEqual([true, false]);
  });

  it.each([
    [
      'the server had the record and then lost it',
      async () => {
        await openWorkout(withRecord({ actual_weight: '60', sets_completed: 2 }, later()));
        closeWorkout();
        await openWorkout(withRecord(null, later() + 1));
      },
    ],
    [
      'the workout was ended and the record later discarded',
      async () => {
        await finishWorkout();
        await refuse(2);
        await discardExercise(2);
        closeWorkout();
        await openWorkout(workout());
      },
    ],
  ])('a held conclusion does not come back after %s', async (_name, then) => {
    await openWorkout(workout());
    await concludeExercise(1);
    await concludeExercise(2);
    closeWorkout();
    await openWorkout(workout());

    await then();

    expect(draftStore.getState().held).toBeNull();
  });
});
