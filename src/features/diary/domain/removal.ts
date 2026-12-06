import type { DayRow } from '@/features/diary/use-day-detail';
import type { CycleTrainings } from '@/services/endpoints/diary';

export type RemovalState = 'removable' | 'concluded' | 'loading' | 'unsupported' | 'unknown_loads';

/** The state of the `cycle-trainings` query as far as the rule cares; `data` only when `ok`. */
export type CyclesInput = { status: 'loading' | 'error' | 'ok'; data?: CycleTrainings };

/**
 * What the day offers about removing its schedule (DUNS-01..04, DUNS-19, AD-005). The precedence is
 * `concluded` (the server, a load or this device says the workout was done, any entry of the date),
 * `loading`, `unsupported` (no training carries `scheduled_dates`, so the server lacks the rule that
 * refuses to delete loads, or the query failed), `unknown_loads` (a load could not be read), `removable`.
 * The date need not be listed in `scheduled_dates`: the server refuses with 409 and the loads and the
 * device were already checked.
 */
export function removalState(
  date: string,
  rows: DayRow[],
  cycles: CyclesInput,
  localConcluded: ReadonlySet<string>,
): RemovalState {
  const trainings = cycles.status === 'ok' ? (cycles.data ?? []).flatMap((cycle) => cycle.trainings) : [];
  const entries = trainings.flatMap((training) => training.scheduled_dates ?? []).filter((scheduled) => scheduled.date === date);
  const loaded = rows.some(({ load }) => load.kind === 'registered' || load.kind === 'pending');
  if (entries.some((entry) => entry.has_executions) || loaded || localConcluded.has(date)) return 'concluded';
  if (cycles.status === 'loading') return 'loading';
  if (!trainings.some((training) => training.scheduled_dates !== undefined)) return 'unsupported';
  if (rows.some(({ load }) => load.kind === 'unknown')) return 'unknown_loads';
  return 'removable';
}
