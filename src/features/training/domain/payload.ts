import { isPyramid, resolveLoads, type PlannedVolume } from '@/features/training/domain/loads';
import type { SkipReason } from '@/services/endpoints/diary';

export type ExecutionPayload = {
  schedule_id: number;
  exercise_id: number;
  actual_weight: string;
  sets_completed: number;
  reps_completed: string | null;
  notes: null;
  /** Only on an exercise left out: a done one is sent as before. */
  status?: 'skipped';
  skip_reason?: SkipReason | null;
};

/** Body of `POST /diary/exercise-executions` for a concluded exercise (TRAIN-13). */
export function buildPayload(
  scheduleId: number,
  exercise: PlannedVolume & { id: number },
  loads: string[],
  checked: boolean[],
): ExecutionPayload {
  // Same convention as the web: nothing filled means bodyweight, a pyramid joins its steps with `-`. A set left empty
  // takes the load above it, except in a pyramid, where it is bodyweight, and a bodyweight set among loads is sent as 0
  // (SETROW-06, UXS-41).
  const resolved = resolveLoads(loads, isPyramid(exercise.planned_reps));
  let actualWeight = '';
  if (resolved.some(Boolean)) {
    const same = resolved.every((load) => load === resolved[0]);
    actualWeight = !isPyramid(exercise.planned_reps) && same ? resolved[0] : `${resolved.map((load) => load || '0').join('-')}kg`;
  }
  return {
    schedule_id: scheduleId,
    exercise_id: exercise.id,
    actual_weight: actualWeight,
    sets_completed: checked.filter(Boolean).length,
    reps_completed: exercise.planned_reps,
    notes: null,
  };
}
