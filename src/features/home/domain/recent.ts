import { DEFAULT_WORKOUT_NAME, isIsoDate } from '@/features/home/domain/today';
import type { CycleTrainings } from '@/services/endpoints/diary';

export const RECENT_LIMIT = 3;

export type RecentWorkout = { date: string; name: string };

/**
 * The latest concluded workouts, newest first, today included and the future never (HOME-12). The name comes
 * from `scheduled_dates`; a day concluded only on this device is "Treino". `null` when the conclusion is
 * unknown, so the block stays hidden (HOME-13).
 */
export function recentWorkouts(
  cycles: CycleTrainings | null | undefined,
  done: ReadonlySet<string> | null,
  today: string,
  limit = RECENT_LIMIT,
): RecentWorkout[] | null {
  if (done === null) return null;
  const names = new Map<string, string>();
  for (const cycle of cycles ?? []) {
    for (const training of cycle.trainings) {
      for (const { date } of training.scheduled_dates ?? []) {
        if (!names.has(date)) names.set(date, training.name);
      }
    }
  }
  return [...done]
    .filter((date) => isIsoDate(date) && date <= today)
    .sort((a, b) => (a < b ? 1 : -1))
    .slice(0, limit)
    .map((date) => ({ date, name: names.get(date) ?? DEFAULT_WORKOUT_NAME }));
}
