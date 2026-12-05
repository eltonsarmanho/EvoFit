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

/** Number of load inputs: one per step for a pyramid, otherwise a single one (TRAIN-05). */
export function loadEntryCount(exercise: PlannedVolume): number {
  return isPyramid(exercise.planned_reps) ? repValues(exercise.planned_reps).length : 1;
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
