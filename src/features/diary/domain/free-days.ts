import { addDaysIso } from '@/features/training/domain/dates';
import type { Cycle } from '@/services/endpoints/diary';

export const FREE_DAYS_LIMIT = 7;

/**
 * The next days of `cycle` without a training, from tomorrow on: a date takes one training only, of any cycle
 * (UXS-24). A date the server still refuses is told by its 409.
 */
export function freeDays(cycles: readonly Cycle[], cycle: Cycle, today: string, limit = FREE_DAYS_LIMIT): string[] {
  const taken = new Set(cycles.flatMap((each) => each.trainings.flatMap((training) => training.scheduled_dates ?? [])).map((entry) => entry.date));
  const days: string[] = [];
  const tomorrow = addDaysIso(today, 1);
  for (let date = cycle.start_date > tomorrow ? cycle.start_date : tomorrow; date <= cycle.end_date && days.length < limit; date = addDaysIso(date, 1)) {
    if (!taken.has(date)) days.push(date);
  }
  return days;
}
