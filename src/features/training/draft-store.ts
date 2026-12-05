import * as Haptics from 'expo-haptics';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { exerciseStatus, type ExerciseStatus } from '@/features/training/domain/exercise-status';
import { loadEntryCount, prefillLoads, setCount, stepLoad as stepLoadText } from '@/features/training/domain/loads';
import { getLocalDb } from '@/features/training/outbox';
import type { DayExercise } from '@/services/endpoints/diary';
import { getDrafts, upsertDraft } from '@/services/local-store/drafts-repo';
import type { DraftRow, OutboxStatus } from '@/services/local-store/local-db';
import { listBySchedule } from '@/services/local-store/outbox-repo';

export const SAVE_ERROR = 'Não foi possível guardar no aparelho. Não feche o app.';

/** What the screen shows for one exercise; the server-side facts mirror the `drafts` and `outbox` rows. */
export type ExerciseDraft = {
  loads: string[];
  checked: boolean[];
  concludedVersion: number;
  savedVersion: number;
  dirty: boolean;
  /** Status of the queue item of this exercise, null when nothing waits to be sent. */
  outbox: OutboxStatus | null;
};

export type DraftState = {
  userId: string | null;
  scheduleId: number | null;
  workoutDate: string | null;
  plan: Record<number, DayExercise>;
  items: Record<number, ExerciseDraft>;
  saveError: string | null;
};

const initialState: DraftState = {
  userId: null,
  scheduleId: null,
  workoutDate: null,
  plan: {},
  items: {},
  saveError: null,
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

function initialItem(exercise: DayExercise): ExerciseDraft {
  return {
    loads: prefillLoads(exercise.weight, exercise),
    checked: Array<boolean>(setCount(exercise)).fill(false),
    concludedVersion: 0,
    savedVersion: 0,
    dirty: false,
    outbox: null,
  };
}

/** Stored values win over the server's (TRAIN-17); a stored shape that does not fit the exercise is not trusted. */
function restoredItem(exercise: DayExercise, row: DraftRow | undefined, outbox: OutboxStatus | null): ExerciseDraft {
  const base = initialItem(exercise);
  if (!row) return { ...base, outbox };
  const loads = parseArray(row.loads, isText);
  const checked = parseArray(row.checked, isFlag);
  return {
    loads: loads && loads.length === loadEntryCount(exercise) ? loads : base.loads,
    checked: checked && checked.length === setCount(exercise) ? checked : base.checked,
    concludedVersion: row.concluded_version,
    savedVersion: row.saved_version,
    dirty: row.dirty === 1,
    outbox,
  };
}

/** Shows `exercises` of the training `scheduleId` of `userId`, restoring the stored draft (TRAIN-17, TRAIN-18). */
export function openWorkout(input: {
  userId: string;
  scheduleId: number;
  workoutDate: string;
  exercises: DayExercise[];
}): Promise<void> {
  return serial(async () => {
    const { userId, scheduleId, workoutDate, exercises } = input;
    const current = get();
    const same = current.userId === userId && current.scheduleId === scheduleId;
    let rows: DraftRow[] = [];
    let queued: Awaited<ReturnType<typeof listBySchedule>> = [];
    try {
      const db = getLocalDb();
      rows = await getDrafts(db, userId, scheduleId);
      queued = await listBySchedule(db, userId, scheduleId);
    } catch {
      // unreadable database: the workout opens from the server data; writes report their own failure
    }
    const plan = same ? { ...current.plan } : {};
    const items = same ? { ...current.items } : {};
    for (const exercise of exercises) {
      plan[exercise.id] = exercise;
      // What is already in memory is newer than anything stored: reopening never overwrites it.
      items[exercise.id] ??= restoredItem(
        exercise,
        rows.find((row) => row.exercise_id === exercise.id),
        queued.find((row) => row.exercise_id === exercise.id)?.status ?? null,
      );
    }
    set({ userId, scheduleId, workoutDate, plan, items, saveError: same ? current.saveError : null });
  });
}

/** Forgets the open workout (leaving the screen); nothing is deleted from SQLite. */
export function closeWorkout(): void {
  set(initialState);
}

function toRow(state: DraftState, exerciseId: number, item: ExerciseDraft): Omit<DraftRow, 'user_id'> {
  return {
    schedule_id: state.scheduleId as number,
    exercise_id: exerciseId,
    workout_date: state.workoutDate as string,
    loads: JSON.stringify(item.loads),
    checked: JSON.stringify(item.checked),
    concluded_version: item.concludedVersion,
    saved_version: item.savedVersion,
    dirty: item.dirty ? 1 : 0,
    updated_at: Date.now(),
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
    if (!item || before.userId === null) return;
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

/** "+" / "−" of an entry: 2.5 kg within 0..999 (TRAIN-07). */
export function stepLoad(exerciseId: number, index: number, delta: 2.5 | -2.5): Promise<void> {
  return edit(exerciseId, (item) =>
    index < 0 || index >= item.loads.length
      ? null
      : { loads: item.loads.map((load, i) => (i === index ? stepLoadText(load, delta) : load)), checked: item.checked },
  );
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

/** Derived state of one exercise from its queue item and draft, never from a flag set by a tap (TRAIN-27). */
export function selectStatus(state: DraftState, exerciseId: number): ExerciseStatus {
  const item = state.items[exerciseId];
  if (!item) return 'not_done';
  return exerciseStatus({
    outboxRow: item.outbox ? { status: item.outbox } : null,
    draft: { saved_version: item.savedVersion, dirty: item.dirty ? 1 : 0 },
  });
}
