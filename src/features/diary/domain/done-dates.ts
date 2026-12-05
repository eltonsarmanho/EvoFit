import type { CycleTraining, CycleTrainings } from '@/services/endpoints/diary';

/**
 * Dates with a concluded workout: `has_executions` of every training's `scheduled_dates` plus the dates
 * concluded on this device (DIARY-06). `null` when the server sent no `scheduled_dates` (older backend)
 * or no cycles, so the UI hides the mark instead of showing a wrong one (DIARY-13, DIARY-29).
 */
export function doneDates(
  cycles: CycleTrainings | null | undefined,
  localConcluded: ReadonlySet<string>,
): ReadonlySet<string> | null {
  const trainings = (cycles ?? []).flatMap((cycle) => cycle.trainings);
  if (!trainings.some((training) => training.scheduled_dates !== undefined)) return null;
  const done = new Set(localConcluded);
  for (const training of trainings) {
    for (const entry of training.scheduled_dates ?? []) {
      if (entry.has_executions) done.add(entry.date);
    }
  }
  return done;
}

/** Concluded scheduled dates of one training, by the server or by this device (DIARY-28). */
export function doneCount(training: CycleTraining, localConcluded: ReadonlySet<string>): number {
  return (training.scheduled_dates ?? []).filter(
    (entry) => entry.has_executions || localConcluded.has(entry.date),
  ).length;
}
