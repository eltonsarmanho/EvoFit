import type { CalendarDay, CycleTrainings } from '@/services/endpoints/diary';

/** Name shown when only this device knows the workout (no `scheduled_dates` entry names it). */
export const DEFAULT_WORKOUT_NAME = 'Treino';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Whether `value` is written `YYYY-MM-DD`; the server's date strings are not validated by the schema. */
export const isIsoDate = (value: string) => ISO_DATE.test(value);

/** Read state of the month of today: it decides whether the card may say anything about the day (HOME-05). */
export type ReadStatus = 'loading' | 'error' | 'ready';

export type TodayState =
  | { kind: 'unknown' }
  | { kind: 'scheduled'; name: string; resume: boolean }
  | { kind: 'concluded'; name: string }
  | { kind: 'rest' };

/**
 * What the card of today shows (HOME-01, HOME-06). `unknown` while the month loads or failed: neither rest
 * nor conclusion is asserted. Only `done` (server plus device, null when the server cannot say) proves a
 * conclusion; a workout started today and not concluded is `resume` of a `scheduled` workout.
 */
export function todayState({
  today,
  status,
  day,
  done,
  started,
}: {
  today: string;
  status: ReadStatus;
  day: CalendarDay | undefined;
  done: ReadonlySet<string> | null;
  /** Dates with any exercise registered, on this device or on the server. */
  started: ReadonlySet<string>;
}): TodayState {
  if (status !== 'ready') return { kind: 'unknown' };
  const name = day?.scheduled_training || DEFAULT_WORKOUT_NAME;
  if (done?.has(today)) return { kind: 'concluded', name };
  if (!day?.scheduled_training) return { kind: 'rest' };
  return { kind: 'scheduled', name, resume: started.has(today) };
}

/** The earliest scheduled day after `today` and the name of its training; a repeated date keeps the first name (HOME-04). */
export function nextWorkout(
  cycles: CycleTrainings | null | undefined,
  today: string,
): { date: string; name: string } | null {
  let next: { date: string; name: string } | null = null;
  for (const cycle of cycles ?? []) {
    for (const training of cycle.trainings) {
      for (const { date } of training.scheduled_dates ?? []) {
        if (isIsoDate(date) && date > today && (next === null || date < next.date)) next = { date, name: training.name };
      }
    }
  }
  return next;
}
