/** The planned-volume fields of a server exercise that the load rules read. */
export type PlannedVolume = {
  planned_sets: number | null;
  planned_reps: string | null;
};

function repValues(plannedReps: string | null): string[] {
  if (!plannedReps) return [];
  return plannedReps.split('-').map((part) => part.trim());
}

/** A pyramid has 2 or more values separated by `-` (TRAIN-05). */
export function isPyramid(plannedReps: string | null): boolean {
  const values = repValues(plannedReps);
  return values.length >= 2 && values.every((value) => value !== '');
}

/** Ticks of the exercise: pyramid values, else `planned_sets`, at least 1. */
export function setCount(exercise: PlannedVolume): number {
  if (isPyramid(exercise.planned_reps)) return repValues(exercise.planned_reps).length;
  const sets = exercise.planned_sets;
  return sets !== null && sets > 0 ? sets : 1;
}

/** Number of load inputs: one per set, for a pyramid or not (SETROW-01). */
export function loadEntryCount(exercise: PlannedVolume): number {
  return setCount(exercise);
}

/** The prescribed repetitions of set `index`: the step of a pyramid, else `planned_reps`, null when there are none (SETROW-09). */
export function repsOfSet(exercise: PlannedVolume, index: number): string | null {
  if (isPyramid(exercise.planned_reps)) return repValues(exercise.planned_reps)[index] ?? null;
  const reps = exercise.planned_reps?.trim();
  return reps ? reps : null;
}

/** An empty entry takes the load above it, and the first one stays empty, which is bodyweight (SETROW-05). */
export function resolveLoads(loads: string[]): string[] {
  const resolved: string[] = [];
  loads.forEach((load, index) => resolved.push(load.trim() || (resolved[index - 1] ?? '')));
  return resolved;
}

/** `37.5` is shown as `37,5 kg` (SETROW-08); an empty entry has no text. */
export function loadText(load: string): string | null {
  return load ? `${load.replace('.', ',')} kg` : null;
}

/** Web algorithm (TRAIN-06): strip `kg`, split by `-`; same count -> one each, one value -> repeat, else empty. */
export function prefillLoads(weight: string | null, exercise: PlannedVolume): string[] {
  const count = loadEntryCount(exercise);
  const empty = Array<string>(count).fill('');
  if (!weight) return empty;
  const parts = weight
    .replace(/\s*kg\s*/gi, '')
    .trim()
    .split('-')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === count) return parts;
  if (parts.length === 1) return Array<string>(count).fill(parts[0]);
  return empty;
}

/**
 * The load the field starts from: the record of this date, else the last session of the cycle, else none, never
 * the trainer's default (LOAD-03). A server that does not tell the record keeps the resolved `weight`.
 */
export function startingWeight(exercise: {
  weight: string | null;
  last_session_weight: string | null;
  recorded?: { actual_weight: string } | null;
}): string | null {
  if (exercise.recorded === undefined) return exercise.weight;
  return exercise.recorded ? exercise.recorded.actual_weight : exercise.last_session_weight;
}

export const MAX_LOAD = 999;

const LOAD_PATTERN = /^\d{1,3}(?:[.,]\d)?$/;

/** 0 to 999 kg, at most 1 decimal, comma accepted and turned into a dot, empty is bodyweight (TRAIN-08). */
export function validateLoad(text: string): { ok: true; value: string } | { ok: false } {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: true, value: '' };
  if (!LOAD_PATTERN.test(trimmed)) return { ok: false };
  const value = trimmed.replace(',', '.');
  return Number(value) > MAX_LOAD ? { ok: false } : { ok: true, value };
}
