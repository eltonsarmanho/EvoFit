import type { DayRow } from '@/features/diary/use-day-detail';
import type { CycleTrainings } from '@/services/endpoints/diary';

export type RemovalState = 'removable' | 'concluded' | 'hidden';

/**
 * What the day offers about removing its schedule (DUNS-01..04, AD-005). `hidden` when the server never
 * confirmed the date in `scheduled_dates` (older backend, ended cycle, still loading) or a load could not be
 * read: removing there could delete loads. `concluded` when the server, a load or this device says the
 * workout was done (any entry of the date, in any training).
 */
export function removalState(
  date: string,
  rows: DayRow[],
  cycles: CycleTrainings | null | undefined,
  localConcluded: ReadonlySet<string>,
): RemovalState {
  const entries = (cycles ?? [])
    .flatMap((cycle) => cycle.trainings)
    .flatMap((training) => training.scheduled_dates ?? [])
    .filter((scheduled) => scheduled.date === date);
  if (entries.length === 0) return 'hidden';
  const loaded = rows.some(({ load }) => load.kind === 'registered' || load.kind === 'pending');
  if (entries.some((entry) => entry.has_executions) || loaded || localConcluded.has(date)) return 'concluded';
  if (rows.some(({ load }) => load.kind === 'unknown')) return 'hidden';
  return 'removable';
}
