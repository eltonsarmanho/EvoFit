import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { exerciseStatus, type ExerciseStatus } from '@/features/training/domain/exercise-status';
import { isPyramid, loadEntryCount, prefillLoads, setCount, startingWeight, validateLoad } from '@/features/training/domain/loads';
import { buildPayload, type ExecutionPayload } from '@/features/training/domain/payload';
import { buildSkipPayload } from '@/features/training/domain/skip';
import { getLocalDb, getOutbox } from '@/features/training/outbox';
import { AppApiError } from '@/services/api/errors';
import { deleteExecution, type DayExercise, type SkipReason } from '@/services/endpoints/diary';
import { deleteDraft, getDrafts, putUnconcludedDraft, upsertDraft, type DraftInput } from '@/services/local-store/drafts-repo';
import type { DraftRow, LocalDb, OutboxStatus } from '@/services/local-store/local-db';
import { discardItem, enqueue, getOutboxItem, listBySchedule, remove, requeue } from '@/services/local-store/outbox-repo';

export const SAVE_ERROR = 'Não foi possível guardar no aparelho. Não feche o app.';
export const UNREAD_ERROR = 'Conecte-se à internet para carregar o que está salvo antes de alterar.';

/** What the screen shows for one exercise; the server-side facts mirror the `drafts` and `outbox` rows. */
export type ExerciseDraft = {
  loads: string[];
  checked: boolean[];
  concludedVersion: number;
  savedVersion: number;
  dirty: boolean;
  /** Status of the queue item of this exercise, null when nothing waits to be sent. */
  outbox: OutboxStatus | null;
  /** When a refused change was discarded, while no read told what the server holds. Nothing is saved meanwhile. */
  unread?: number;
  /** Null when not skipped, empty when skipped without a reason (PART-06). */
  skipReason: string | null;
};

export type DraftState = {
  userId: string | null;
  scheduleId: number | null;
  workoutDate: string | null;
  plan: Record<number, DayExercise>;
  items: Record<number, ExerciseDraft>;
  saveError: string | null;
  /** Exercises being unmarked: more taps on them are ignored. */
  removing: number[];
  /** The conclusion that would end the workout, not written until the summary confirms it (PART-09). */
  held: number | null;
};

const initialState: DraftState = {
  userId: null,
  scheduleId: null,
  workoutDate: null,
  plan: {},
  items: {},
  saveError: null,
  removing: [],
  held: null,
};

/** The one store of the open workout (a vanilla store: actions are plain functions below). */
export const draftStore: StoreApi<DraftState> = createStore<DraftState>(() => initialState);

const get = () => draftStore.getState();
const set = (partial: Partial<DraftState> | ((state: DraftState) => Partial<DraftState>)) => draftStore.setState(partial);

/**
 * Every action runs one at a time: it reads the latest state, writes SQLite and only then changes
 * memory (TRAIN-16), so quick taps can neither reorder nor lose each other.
 */
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const result = chain.then(task, task);
  chain = result.catch(() => undefined);
  return result;
}

function parseArray<T>(text: string, accept: (value: unknown) => value is T): T[] | null {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) && value.every(accept) ? value : null;
  } catch {
    return null;
  }
}
const isText = (value: unknown): value is string => typeof value === 'string';
const isFlag = (value: unknown): value is boolean => typeof value === 'boolean';

/** An exercise that is not a pyramid has one load for every set: the first one (SINGLE-09). */
function oneLoad(exercise: DayExercise, loads: string[]): string[] {
  return isPyramid(exercise.planned_reps) ? loads : loads.map(() => loads[0] ?? '');
}

function initialItem(exercise: DayExercise): ExerciseDraft {
  return {
    loads: oneLoad(exercise, prefillLoads(startingWeight(exercise), exercise)),
    checked: Array<boolean>(setCount(exercise)).fill(false),
    concludedVersion: 0,
    savedVersion: 0,
    dirty: false,
    outbox: null,
    skipReason: null,
  };
}

/** Concluded on this device or recorded on the server: waiting to be sent counts. */
const marked = (item: ExerciseDraft) => item.outbox !== null || item.concludedVersion > 0;

/** A draft whose values the device does not know keeps `updated_at` negated: the first read newer than that replaces them. */
const awaitsRead = (row: DraftRow | undefined): boolean => row !== undefined && row.updated_at < 0;

/**
 * Whether a read of the day says the server holds a record, null when it cannot tell: a server without `recorded`, or a
 * read that is not newer than the last change on this device (TOG-09).
 */
function serverSays(exercise: DayExercise, row: DraftRow | undefined, readAt: number): boolean | null {
  if (exercise.recorded === undefined || (row && readAt <= Math.abs(row.updated_at))) return null;
  return exercise.recorded !== null;
}

/** The reason of a skipped record on the server (empty without one), null when it is a done one. */
const serverSkip = (exercise: DayExercise): string | null =>
  exercise.recorded?.status === 'skipped' ? (exercise.recorded.skip_reason ?? '') : null;

/** An exercise as the server has it: concluded, with the sets it recorded. */
function recordedItem(exercise: DayExercise): ExerciseDraft {
  const base = initialItem(exercise);
  const done = exercise.recorded?.sets_completed ?? 0;
  const checked = base.checked.map((_, index) => index < done);
  return { ...base, checked, concludedVersion: 1, savedVersion: 1, skipReason: serverSkip(exercise) };
}

/** A draft stored before one load per set had a single load for an exercise that is not a pyramid: every set gets it (SETROW-12, SINGLE-09). */
function restoredLoads(loads: string[] | null, exercise: DayExercise): string[] | null {
  const count = loadEntryCount(exercise);
  if (loads?.length === count) return oneLoad(exercise, loads);
  return loads?.length === 1 && !isPyramid(exercise.planned_reps) ? Array<string>(count).fill(loads[0]) : null;
}

/**
 * Stored values win over the server's (TRAIN-17), unless a newer read says otherwise (`says`). A stored shape that does
 * not fit the exercise is not trusted.
 */
function restoredItem(exercise: DayExercise, row: DraftRow | undefined, outbox: OutboxStatus | null, says: boolean | null): ExerciseDraft {
  const base = initialItem(exercise);
  // Skipped here and done on the server, or the other way round (another device, the website): the server wins.
  const overruled = says === true && row !== undefined && (row.skip_reason ?? null) !== serverSkip(exercise);
  if (says === true && (!row || row.concluded_version === 0 || awaitsRead(row) || overruled)) return recordedItem(exercise);
  if (!row) return { ...base, outbox };
  const loads = parseArray(row.loads, isText);
  const checked = parseArray(row.checked, isFlag);
  const item: ExerciseDraft = {
    loads: restoredLoads(loads, exercise) ?? base.loads,
    checked: checked && checked.length === setCount(exercise) ? checked : base.checked,
    concludedVersion: row.concluded_version,
    savedVersion: row.saved_version,
    dirty: row.dirty === 1,
    outbox,
    unread: says === null && awaitsRead(row) ? -row.updated_at : undefined,
    skipReason: row.skip_reason ?? null,
  };
  // The record was removed elsewhere: not concluded any more, what was typed stays.
  return says === false ? { ...item, concludedVersion: 0, savedVersion: 0, dirty: false, skipReason: null } : item;
}

/** Shows `exercises` of the training `scheduleId` of `userId`, restoring the stored draft (TRAIN-17, TRAIN-18). */
export function openWorkout(input: {
  userId: string;
  scheduleId: number;
  workoutDate: string;
  exercises: DayExercise[];
  /** When the day was read from the server, in ms. */
  readAt?: number;
}): Promise<void> {
  return serial(async () => {
    const { userId, scheduleId, workoutDate, exercises, readAt = 0 } = input;
    const current = get();
    const same = current.userId === userId && current.scheduleId === scheduleId;
    let rows: DraftRow[] = [];
    let queued: Awaited<ReturnType<typeof listBySchedule>> = [];
    try {
      const db = getLocalDb();
      // The queue first: a send confirmed between the two reads is then already in the drafts.
      queued = await listBySchedule(db, userId, scheduleId);
      rows = await getDrafts(db, userId, scheduleId);
    } catch {
      // unreadable database: the workout opens from the server data; writes report their own failure
    }
    const parked = heldOf(userId, scheduleId);
    // The plan is only what the day has now, so an exercise the trainer removed no longer counts as missing or done.
    const plan: Record<number, DayExercise> = {};
    const items = same ? { ...current.items } : {};
    for (const exercise of exercises) {
      plan[exercise.id] = exercise;
      const row = rows.find((candidate) => candidate.exercise_id === exercise.id);
      const outbox = queued.find((candidate) => candidate.exercise_id === exercise.id)?.status ?? null;
      const says = outbox === null ? serverSays(exercise, row, readAt) : null;
      const inMemory = items[exercise.id];
      // What is in memory is newer than anything stored: only a newer read that disagrees corrects it, or the first one
      // after a discard.
      const agrees = inMemory && says === marked(inMemory) && !awaitsRead(row) && (!says || inMemory.skipReason === serverSkip(exercise));
      if (inMemory && (says === null || agrees)) continue;
      items[exercise.id] = restoredItem(exercise, row, outbox, says);
      if (says === false && row && row.concluded_version > 0) {
        try {
          await putUnconcludedDraft(getLocalDb(), userId, { ...row, skip_reason: null, updated_at: Date.now() });
        } catch {
          // the next opening reads it again
        }
      }
    }
    // A held conclusion outlives the screen, or a done exercise would be ended as skipped.
    const waiting = same ? current.held : parked;
    const held = waiting !== null && items[waiting] && !marked(items[waiting]) ? waiting : null;
    // Recorded in the meantime: it must not come back if that record goes away later.
    if (waiting !== null && held === null && items[waiting]) keepHeld({ userId, scheduleId }, null);
    set({ userId, scheduleId, workoutDate, plan, items, saveError: same ? current.saveError : null, held });
  });
}

/**
 * The held conclusion of each workout: it outlives the screen, not the app, because nothing is written before the
 * summary confirms it (PART-09). Tied to the database in use.
 */
const parkedByDb = new WeakMap<LocalDb, Map<string, number>>();

function keepHeld({ userId, scheduleId }: Pick<DraftState, 'userId' | 'scheduleId'>, exerciseId: number | null): void {
  try {
    const db = getLocalDb();
    const parked = parkedByDb.get(db) ?? new Map<string, number>();
    if (exerciseId === null) parked.delete(`${userId}:${scheduleId}`);
    else parked.set(`${userId}:${scheduleId}`, exerciseId);
    parkedByDb.set(db, parked);
  } catch {
    // no database: held only while the screen is open
  }
}

function heldOf(userId: string, scheduleId: number): number | null {
  try {
    return parkedByDb.get(getLocalDb())?.get(`${userId}:${scheduleId}`) ?? null;
  } catch {
    return null;
  }
}

/** Signing out erases the student's data, the held conclusions too. */
export function forgetHeld(): void {
  try {
    parkedByDb.delete(getLocalDb());
  } catch {
    // no database: nothing was kept
  }
}

/** Forgets the open workout (leaving the screen); nothing is deleted from SQLite. */
export function closeWorkout(): void {
  set(initialState);
}

function toRow(state: DraftState, exerciseId: number, item: ExerciseDraft): DraftInput {
  return {
    schedule_id: state.scheduleId as number,
    exercise_id: exerciseId,
    workout_date: state.workoutDate as string,
    loads: JSON.stringify(item.loads),
    checked: JSON.stringify(item.checked),
    concluded_version: item.concludedVersion,
    saved_version: item.savedVersion,
    dirty: item.dirty ? 1 : 0,
    // Edits keep the mark of an unread draft, so the read still replaces it.
    updated_at: item.unread ? -item.unread : Date.now(),
    skip_reason: item.skipReason,
  };
}

const sameWorkout = (a: DraftState, b: DraftState) => a.userId === b.userId && a.scheduleId === b.scheduleId;

/**
 * Applies an edit of loads or checks: SQLite first, memory after (TRAIN-16). A failed write keeps the
 * edit in memory and raises `saveError` (TRAIN-19). Editing a concluded exercise marks it changed (TRAIN-15).
 */
function edit(exerciseId: number, change: (item: ExerciseDraft) => Pick<ExerciseDraft, 'loads' | 'checked'> | null): Promise<void> {
  return serial(async () => {
    const before = get();
    const item = before.items[exerciseId];
    // A skipped exercise is only shown: an edit would turn it into a done one.
    if (!item || before.userId === null || item.skipReason !== null) return;
    const patch = change(item);
    if (!patch) return;
    const next: ExerciseDraft = { ...item, ...patch, dirty: item.dirty || item.concludedVersion > 0 };
    let failed = false;
    try {
      await upsertDraft(getLocalDb(), before.userId, toRow(before, exerciseId, next));
    } catch {
      failed = true;
    }
    const after = get();
    if (!sameWorkout(before, after)) return;
    set({
      items: { ...after.items, [exerciseId]: { ...(after.items[exerciseId] ?? next), loads: next.loads, checked: next.checked, dirty: next.dirty } },
      saveError: failed ? SAVE_ERROR : null,
    });
  });
}

/** Types a load into one entry (TRAIN-05); validation happens when the exercise is concluded (TRAIN-08). */
export function setLoad(exerciseId: number, index: number, text: string): Promise<void> {
  return edit(exerciseId, (item) =>
    index < 0 || index >= item.loads.length ? null : { loads: item.loads.map((load, i) => (i === index ? text : load)), checked: item.checked },
  );
}

/** Types the same load into every set of an exercise that is not a pyramid (SINGLE-03). */
export function setAllLoads(exerciseId: number, text: string): Promise<void> {
  return edit(exerciseId, (item) => ({ loads: item.loads.map(() => text), checked: item.checked }));
}

/** Toggles a set check and gives a short vibration; a vibration failure never blocks the check (TRAIN-09). */
export async function toggleSet(exerciseId: number, setIndex: number): Promise<void> {
  await edit(exerciseId, (item) =>
    setIndex < 0 || setIndex >= item.checked.length
      ? null
      : { loads: item.loads, checked: item.checked.map((flag, i) => (i === setIndex ? !flag : flag)) },
  );
  try {
    void Promise.resolve(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(() => undefined);
  } catch {
    // no haptic engine: the check already happened
  }
}

/** "Marcar todas as séries" and its undo write the ticks as they are given. */
export function setChecks(exerciseId: number, checked: boolean[]): Promise<void> {
  return edit(exerciseId, (item) => (checked.length === item.checked.length ? { loads: item.loads, checked } : null));
}

/**
 * Takes back "Marcar todas as séries" (UXS-06): releases a held conclusion, or removes the record the same way
 * "Desmarcar exercício" does, and puts the ticks back. A refused removal changes nothing (UXS-37).
 */
export async function undoCheckAll(exerciseId: number, before: boolean[]): Promise<Awaited<ReturnType<typeof unmarkExercise>>> {
  const state = get();
  if (state.held === exerciseId) releaseHeld();
  else if (selectConcluded(state, exerciseId)) {
    const result = await unmarkExercise(exerciseId);
    if (!result.ok) return result;
  }
  await setChecks(exerciseId, before);
  return { ok: true };
}

/** The save problem to show on a card: the wait for a read is said only where it holds, and only while it does. */
export function selectSaveError(state: DraftState, exerciseId: number): string | null {
  return state.saveError === UNREAD_ERROR && !state.items[exerciseId]?.unread ? null : state.saveError;
}

/** Derived state of one exercise from its queue item and draft, never from a flag set by a tap (TRAIN-27). */
export function selectStatus(state: DraftState, exerciseId: number): ExerciseStatus {
  const item = state.items[exerciseId];
  if (!item) return 'not_done';
  return exerciseStatus({
    outboxRow: item.outbox ? { status: item.outbox } : null,
    draft: { saved_version: item.savedVersion, dirty: item.dirty ? 1 : 0 },
  });
}

/** True when the exercise counts as concluded; one being unmarked still does until that is confirmed. */
export function selectConcluded(state: DraftState, exerciseId: number): boolean {
  const item = state.items[exerciseId];
  return item !== undefined && marked(item);
}

/** True when every exercise is concluded and none was refused: from here on nothing is unmarked (TOG-13). */
export function selectWorkoutConcluded(state: DraftState): boolean {
  const ids = Object.keys(state.plan).map(Number);
  return ids.length > 0 && ids.every((id) => selectConcluded(state, id) && state.items[id].outbox !== 'attention');
}

/** True when the exercise was done: concluded or held for the confirmation, and not skipped or refused. */
export function selectDone(state: DraftState, exerciseId: number): boolean {
  if (state.held === exerciseId) return true;
  const item = state.items[exerciseId];
  return item !== undefined && marked(item) && item.skipReason === null && item.outbox !== 'attention';
}

/** The reason of a skipped exercise (empty without one), null when it was not skipped. */
export function selectSkipped(state: DraftState, exerciseId: number): string | null {
  const item = state.items[exerciseId];
  return item && marked(item) ? item.skipReason : null;
}

/** True when every exercise of the open workout is confirmed by the server (TRAIN-14). */
export function selectAllSaved(state: DraftState): boolean {
  const ids = Object.keys(state.plan).map(Number);
  return ids.length > 0 && ids.every((id) => selectStatus(state, id) === 'saved');
}

export type ConcludeResult =
  | { ok: true }
  | { ok: false; reason: 'invalid'; invalid: number[] }
  | { ok: false; reason: 'save' }
  /** This conclusion would end the workout of `total` exercises: ask first and call again with `confirmed`. */
  | { ok: false; reason: 'confirm'; total: number };

/** Queues one record and writes its draft, inside the caller's transaction. */
async function writeRecord(
  tx: LocalDb,
  state: DraftState,
  exerciseId: number,
  payload: ExecutionPayload,
  item: ExerciseDraft,
): Promise<ExerciseDraft> {
  const userId = state.userId as string;
  const scheduleId = state.scheduleId as number;
  const version = await enqueue(tx, userId, {
    schedule_id: scheduleId,
    exercise_id: exerciseId,
    payload: JSON.stringify(payload),
    now: Date.now(),
  });
  const written: ExerciseDraft = { ...item, concludedVersion: version, dirty: false };
  await upsertDraft(tx, userId, toRow(state, exerciseId, written));
  const queued = await getOutboxItem(tx, userId, scheduleId, exerciseId);
  return { ...written, outbox: queued?.status ?? 'pending' };
}

/** The loads as they are sent, or the positions of the ones that are not valid. */
function checkLoads(loads: string[]): { loads: string[] } | { invalid: number[] } {
  const checks = loads.map(validateLoad);
  const invalid = checks.flatMap((check, index) => (check.ok ? [] : [index]));
  return invalid.length > 0 ? { invalid } : { loads: checks.map((check) => (check.ok ? check.value : '')) };
}

/**
 * "Concluir exercício": validates the loads (TRAIN-08), then writes the draft and the queue item in one
 * transaction (TRAIN-12, TRAIN-24) and wakes the outbox. A failed write leaves nothing queued and raises
 * `saveError` (TRAIN-19). The conclusion that would end the workout is only held (PART-09).
 */
export function concludeExercise(exerciseId: number, confirmed = false): Promise<ConcludeResult> {
  return serial(async () => {
    const before = get();
    const item = before.items[exerciseId];
    const exercise = before.plan[exerciseId];
    if (!item || !exercise || before.userId === null || before.scheduleId === null) return { ok: false, reason: 'save' };
    const { scheduleId } = before;
    if (item.unread) {
      set({ saveError: UNREAD_ERROR });
      return { ok: false, reason: 'save' };
    }

    const checked = checkLoads(item.loads);
    if ('invalid' in checked) return { ok: false, reason: 'invalid', invalid: checked.invalid };
    const { loads } = checked;
    // Decided inside the serial chain, so two quick taps cannot both think another exercise is still missing (TOG-10).
    const others = Object.keys(before.plan).map(Number).filter((id) => id !== exerciseId);
    if (!confirmed && !marked(item) && others.every((id) => selectConcluded(before, id))) {
      set({ held: exerciseId });
      keepHeld(before, exerciseId);
      return { ok: false, reason: 'confirm', total: others.length + 1 };
    }
    const payload = buildPayload(scheduleId, exercise, loads, item.checked);

    let written: ExerciseDraft;
    try {
      written = await getLocalDb().transaction((tx) => writeRecord(tx, before, exerciseId, payload, { ...item, loads }));
    } catch {
      if (sameWorkout(before, get())) set({ saveError: SAVE_ERROR });
      return { ok: false, reason: 'save' };
    }

    const after = get();
    if (sameWorkout(before, after)) {
      const current = after.items[exerciseId] ?? item;
      set({
        items: {
          ...after.items,
          [exerciseId]: { ...current, loads, concludedVersion: written.concludedVersion, dirty: false, outbox: written.outbox },
        },
        saveError: null,
        held: after.held === exerciseId ? null : after.held,
      });
      if (after.held === exerciseId) keepHeld(after, null);
    }
    getOutbox().kick();
    return { ok: true };
  });
}

/** Forgets the held conclusion ("Desmarcar" on the last exercise). */
export function releaseHeld(): void {
  keepHeld(get(), null);
  set({ held: null });
}

export type FinishResult =
  | { ok: true; skipped: number }
  | { ok: false; reason: 'save' | 'attention' }
  | { ok: false; reason: 'invalid'; exerciseId: number };

/**
 * The confirmation of the summary (PART-06, PART-08): writes the held conclusion and a skipped record for every
 * pending exercise, all or nothing.
 */
export function finishWorkout(reasons: Partial<Record<number, SkipReason>> = {}): Promise<FinishResult> {
  return serial(async () => {
    const before = get();
    if (before.userId === null || before.scheduleId === null) return { ok: false, reason: 'save' };
    const { scheduleId, held } = before;
    const ids = Object.keys(before.plan).map(Number);
    if (ids.some((id) => before.items[id].outbox === 'attention')) return { ok: false, reason: 'attention' };
    const heldId = held !== null && ids.includes(held) && !marked(before.items[held]) ? held : null;
    const pending = ids.filter((id) => id !== heldId && !marked(before.items[id]));
    if ([...pending, heldId].some((id) => id !== null && before.items[id].unread)) {
      set({ saveError: UNREAD_ERROR });
      return { ok: false, reason: 'save' };
    }
    const checked = heldId === null ? null : checkLoads(before.items[heldId].loads);
    if (heldId !== null && checked && 'invalid' in checked) return { ok: false, reason: 'invalid', exerciseId: heldId };

    let written: Record<number, ExerciseDraft>;
    try {
      written = await getLocalDb().transaction(async (tx) => {
        const items: Record<number, ExerciseDraft> = {};
        if (heldId !== null && checked && 'loads' in checked) {
          const item = { ...before.items[heldId], loads: checked.loads };
          const payload = buildPayload(scheduleId, before.plan[heldId], checked.loads, item.checked);
          items[heldId] = await writeRecord(tx, before, heldId, payload, item);
        }
        for (const id of pending) {
          const reason = reasons[id] ?? null;
          const item = before.items[id];
          items[id] = await writeRecord(tx, before, id, buildSkipPayload(scheduleId, id, reason), {
            ...item,
            checked: item.checked.map(() => false),
            skipReason: reason ?? '',
          });
        }
        return items;
      });
    } catch {
      if (sameWorkout(before, get())) set({ saveError: SAVE_ERROR });
      return { ok: false, reason: 'save' };
    }

    const after = get();
    if (sameWorkout(before, after)) set({ items: { ...after.items, ...written }, saveError: null, held: null });
    keepHeld(before, null);
    getOutbox().kick();
    return { ok: true, skipped: pending.length };
  });
}

/** Reads the stored queue and drafts again after the engine changed them (a send, a failure, a confirmation). */
export function refreshWorkout(): Promise<void> {
  return serial(async () => {
    const before = get();
    if (before.userId === null || before.scheduleId === null) return;
    const { userId, scheduleId } = before;
    let rows: DraftRow[];
    let queued: Awaited<ReturnType<typeof listBySchedule>>;
    try {
      const db = getLocalDb();
      rows = await getDrafts(db, userId, scheduleId);
      queued = await listBySchedule(db, userId, scheduleId);
    } catch {
      return;
    }
    const after = get();
    if (!sameWorkout(before, after)) return;
    const items = { ...after.items };
    for (const id of Object.keys(items).map(Number)) {
      const row = rows.find((candidate) => candidate.exercise_id === id);
      const item = items[id];
      items[id] = {
        ...item,
        savedVersion: Math.max(item.savedVersion, row?.saved_version ?? 0),
        outbox: queued.find((candidate) => candidate.exercise_id === id)?.status ?? null,
      };
    }
    set({ items });
  });
}

/** "Tentar de novo": an item that needs attention goes back to pending and is sent (TRAIN-30). */
export function retryExercise(exerciseId: number): Promise<boolean> {
  return serial(async () => {
    const before = get();
    if (before.userId === null || before.scheduleId === null) return false;
    const { userId, scheduleId } = before;
    try {
      const row = await getOutboxItem(getLocalDb(), userId, scheduleId, exerciseId);
      if (row?.status !== 'attention') return false;
      await requeue(getLocalDb(), userId, scheduleId, exerciseId);
    } catch {
      if (sameWorkout(before, get())) set({ saveError: SAVE_ERROR });
      return false;
    }
    const after = get();
    if (sameWorkout(before, after) && after.items[exerciseId]) {
      set({ items: { ...after.items, [exerciseId]: { ...after.items[exerciseId], outbox: 'pending' } } });
    }
    getOutbox().kick();
    return true;
  });
}

/** "Descartar": deletes the queue item and the draft of an exercise that needs attention (TRAIN-31). */
export function discardExercise(exerciseId: number): Promise<boolean> {
  return serial(async () => {
    const before = get();
    const exercise = before.plan[exerciseId];
    if (!exercise || before.userId === null || before.scheduleId === null) return false;
    const { userId, scheduleId } = before;
    // A refused change does not remove an older record: the server still holds the exercise.
    const held = (before.items[exerciseId]?.savedVersion ?? 0) > 0;
    // What the server holds is only known from a read: without one the fields stay empty, never a guess.
    const blank = initialItem(exercise);
    const known = exercise.recorded ? recordedItem(exercise) : { ...blank, loads: blank.loads.map(() => ''), concludedVersion: 1, savedVersion: 1 };
    const next: ExerciseDraft = held ? { ...known, unread: Date.now() } : blank;
    try {
      const done = await getLocalDb().transaction(async (tx) => {
        const row = await getOutboxItem(tx, userId, scheduleId, exerciseId);
        if (row?.status !== 'attention') return false;
        await remove(tx, userId, scheduleId, exerciseId, row.version);
        await deleteDraft(tx, userId, scheduleId, exerciseId);
        if (held) await upsertDraft(tx, userId, toRow(before, exerciseId, next));
        return true;
      });
      if (!done) return false;
    } catch {
      if (sameWorkout(before, get())) set({ saveError: SAVE_ERROR });
      return false;
    }
    const after = get();
    if (sameWorkout(before, after)) set({ items: { ...after.items, [exerciseId]: next } });
    return true;
  });
}

export type UnmarkResult = { ok: true } | { ok: false; reason: 'offline' | 'failed' | 'concluded' | 'ignored' };

/**
 * "Desmarcar exercício": a record that may be on the server is removed there first (TOG-04), one never sent only
 * leaves the queue (TOG-03). Loads and checks stay. Nothing is sent while this runs.
 */
export async function unmarkExercise(exerciseId: number): Promise<UnmarkResult> {
  const before = get();
  const item = before.items[exerciseId];
  const { userId, scheduleId } = before;
  const ignored: UnmarkResult = { ok: false, reason: 'ignored' };
  if (!item || userId === null || scheduleId === null) return ignored;
  if (!marked(item) || before.removing.includes(exerciseId) || selectWorkoutConcluded(before)) return ignored;
  set({ removing: [...before.removing, exerciseId] });
  try {
    return await getOutbox().exclusive(async (isCurrent): Promise<UnmarkResult> => {
      const row = (await getDrafts(getLocalDb(), userId, scheduleId)).find((candidate) => candidate.exercise_id === exerciseId);
      if ((row?.tried ?? 0) > 0 || (row?.saved_version ?? 0) > 0 || item.savedVersion > 0) {
        try {
          await deleteExecution(scheduleId, exerciseId);
        } catch (error) {
          const kind = error instanceof AppApiError ? error : null;
          if (kind?.kind === 'network') return { ok: false, reason: 'offline' };
          return { ok: false, reason: kind?.status === 409 ? 'concluded' : 'failed' };
        }
      }
      if (!isCurrent()) return ignored;
      return serial(async (): Promise<UnmarkResult> => {
        const latest = sameWorkout(before, get()) ? (get().items[exerciseId] ?? item) : item;
        // Unmarked, a skipped one is pending again: it takes ticks and loads.
        const next: ExerciseDraft = { ...latest, concludedVersion: 0, savedVersion: 0, dirty: false, outbox: null, unread: undefined, skipReason: null };
        await getLocalDb().transaction(async (tx) => {
          await discardItem(tx, userId, scheduleId, exerciseId);
          await putUnconcludedDraft(tx, userId, toRow(before, exerciseId, next));
        });
        if (sameWorkout(before, get())) set((state) => ({ items: { ...state.items, [exerciseId]: next }, saveError: null }));
        return { ok: true };
      });
    });
  } catch {
    if (sameWorkout(before, get())) set({ saveError: SAVE_ERROR });
    return { ok: false, reason: 'failed' };
  } finally {
    set((state) => ({ removing: state.removing.filter((id) => id !== exerciseId) }));
  }
}

const NO_LOADS: string[] = [];
const NO_CHECKS: boolean[] = [];

/** The state of one exercise and the actions on it, for the card (design: useExerciseDraft). */
export function useExerciseDraft(exerciseId: number) {
  const item = useStore(draftStore, (state) => state.items[exerciseId]);
  const status = useStore(draftStore, (state) => selectStatus(state, exerciseId));
  const saveError = useStore(draftStore, (state) => selectSaveError(state, exerciseId));
  const concluded = useStore(draftStore, (state) => selectConcluded(state, exerciseId));
  const removing = useStore(draftStore, (state) => state.removing.includes(exerciseId));
  const workoutConcluded = useStore(draftStore, selectWorkoutConcluded);
  const skipped = useStore(draftStore, (state) => selectSkipped(state, exerciseId));
  const held = useStore(draftStore, (state) => state.held === exerciseId);
  // Whether some other exercise still has no record: it names the button of a finished one (UXS-02).
  const pendingElsewhere = useStore(draftStore, (state) =>
    Object.keys(state.plan).some((key) => {
      const id = Number(key);
      return id !== exerciseId && !selectDone(state, id) && selectSkipped(state, id) === null;
    }),
  );
  const actions = useMemo(
    () => ({
      setLoad: (index: number, text: string) => setLoad(exerciseId, index, text),
      setAllLoads: (text: string) => setAllLoads(exerciseId, text),
      toggleSet: (index: number) => toggleSet(exerciseId, index),
      setChecks: (checked: boolean[]) => setChecks(exerciseId, checked),
      undoCheckAll: (before: boolean[]) => undoCheckAll(exerciseId, before),
      conclude: (confirmed?: boolean) => concludeExercise(exerciseId, confirmed),
      unmark: () => unmarkExercise(exerciseId),
      retry: () => retryExercise(exerciseId),
      release: releaseHeld,
      discard: () => discardExercise(exerciseId),
    }),
    [exerciseId],
  );
  return {
    loads: item?.loads ?? NO_LOADS,
    checked: item?.checked ?? NO_CHECKS,
    dirty: item?.dirty ?? false,
    status,
    saveError,
    concluded,
    removing,
    workoutConcluded,
    skipped,
    held,
    pendingElsewhere,
    ...actions,
  };
}
