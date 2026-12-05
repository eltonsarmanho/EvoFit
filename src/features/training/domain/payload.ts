import { isPyramid, type PlannedVolume } from '@/features/training/domain/loads';

export type ExecutionPayload = {
  schedule_id: number;
  exercise_id: number;
  actual_weight: string;
  sets_completed: number;
  reps_completed: string | null;
  notes: null;
};

/** Body of `POST /diary/exercise-executions` for a concluded exercise (TRAIN-13). */
export function buildPayload(
  scheduleId: number,
  exercise: PlannedVolume & { id: number },
  loads: string[],
  checked: boolean[],
): ExecutionPayload {
  // Same convention as the web: empty entries are dropped, and nothing left means bodyweight.
  const filled = loads.map((load) => load.trim()).filter(Boolean);
  let actualWeight = '';
  if (filled.length > 0) {
    actualWeight = isPyramid(exercise.planned_reps) ? `${filled.join('-')}kg` : filled[0];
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
