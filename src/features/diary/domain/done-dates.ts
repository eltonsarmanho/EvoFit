import type { CalendarDay, CycleTraining, CycleTrainings } from '@/services/endpoints/diary';

type ScheduledDate = NonNullable<CycleTraining['scheduled_dates']>[number];

/** How many exercises this device concluded, per date. */
export type LocalCounts = ReadonlyMap<string, number>;

/**
 * Every exercise of the date was concluded: the server says so, or this device concluded as many as the
 * training has, which may not be sent yet (DIARY-06, DIARY-40). One exercise short is not concluded.
 */
export function isDone(training: CycleTraining, entry: ScheduledDate, local: LocalCounts): boolean {
  if (entry.completed) return true;
  return training.exercise_count > 0 && (local.get(entry.date) ?? 0) >= training.exercise_count;
}

/**
 * The dates with a concluded workout. `null` when the server cannot say (no `scheduled_dates` or no `completed`:
 * an older backend or an older stored copy) or there are no cycles, so the UI hides the mark instead of showing a
 * wrong one (DIARY-13, DIARY-29).
 */
export function doneDates(cycles: CycleTrainings | null | undefined, local: LocalCounts): ReadonlySet<string> | null {
  const trainings = (cycles ?? []).flatMap((cycle) => cycle.trainings);
  const entries = trainings.flatMap((training) => training.scheduled_dates ?? []);
  if (!trainings.some((training) => training.scheduled_dates !== undefined)) return null;
  if (entries.some((entry) => entry.completed === undefined)) return null;
  return new Set(
    trainings.flatMap((training) =>
      (training.scheduled_dates ?? []).filter((entry) => isDone(training, entry, local)).map((entry) => entry.date),
    ),
  );
}

/** Concluded scheduled dates of one training (DIARY-28). */
export function doneCount(training: CycleTraining, local: LocalCounts): number {
  return (training.scheduled_dates ?? []).filter((entry) => isDone(training, entry, local)).length;
}

/**
 * Adds the dates the month calendar marks as completed: it knows them with or without an active cycle, so the
 * mark does not vanish when a cycle ends (DONE-06). `null` only when neither source can say.
 */
export function withCalendar(done: ReadonlySet<string> | null, days: readonly CalendarDay[]): ReadonlySet<string> | null {
  const told = days.filter((day) => day.completed !== undefined);
  if (done === null && told.length === 0) return null;
  return new Set([...(done ?? []), ...told.filter((day) => day.completed).map((day) => day.date)]);
}
