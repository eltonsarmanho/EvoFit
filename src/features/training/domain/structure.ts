type PlanExercise = {
  exercise_name: string;
  category?: string | null;
  planned_sets?: number | null;
  planned_reps?: string | null;
};

/** `4 séries · 10-12 repetições`; a missing part is left out, and nothing at all gives null (SCHD-03, SCHD-05). */
export function describePlan(exercise: Pick<PlanExercise, 'planned_sets' | 'planned_reps'>): string | null {
  const sets = exercise.planned_sets;
  const reps = exercise.planned_reps?.trim();
  const parts = [
    sets && sets > 0 ? `${sets} ${sets === 1 ? 'série' : 'séries'}` : null,
    reps ? `${reps} ${reps === '1' ? 'repetição' : 'repetições'}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** The text read by a screen reader for one exercise of the structure (SCHD-03). */
export function planLabel(exercise: PlanExercise): string {
  return [exercise.exercise_name, exercise.category?.trim() || null, describePlan(exercise)].filter(Boolean).join(', ');
}
