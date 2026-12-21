import type { DayRow } from '@/features/diary/use-day-detail';
import type { CycleTrainings } from '@/services/endpoints/diary';

export type RemovalState = 'removable' | 'concluded' | 'loading' | 'unsupported' | 'unconfirmed' | 'unknown_loads';

type Source = 'network' | 'cache';

/** The state of the `cycle-trainings` query as far as the rule cares; `data` and `source` only when `ok`. */
export type CyclesInput = { status: 'loading' | 'error' | 'ok'; data?: CycleTrainings; source?: Source };

/**
 * What the day offers about removing its schedule (DUNS-01..04, DUNS-19, AD-005). The precedence is
 * `concluded` (the server, a load or this device says some exercise was registered, any entry of the date),
 * `loading`, `unconfirmed` (`cycle-trainings`, the day or its executions were read from the stored copy, which
 * proves nothing about the server now, DUNS-20), `unsupported` (no training carries `scheduled_dates`, so the
 * server lacks the rule that refuses to delete loads, or the query failed), `unknown_loads` (a load could not
 * be read), `removable`. `concluded` holds with a copy too: a conclusion is a stable fact.
 * `executionsSource` is `null` when the executions failed or are missing: that is no network proof either, so
 * the day is never `removable`. The date need not be listed in `scheduled_dates`: the server refuses with 409 and the loads and the
 * device were already checked.
 */
export function removalState(
  date: string,
  rows: DayRow[],
  cycles: CyclesInput,
  localConcluded: ReadonlySet<string>,
  daySource: Source,
  executionsSource: Source | null,
): RemovalState {
  const trainings = cycles.status === 'ok' ? (cycles.data ?? []).flatMap((cycle) => cycle.trainings) : [];
  const entries = trainings.flatMap((training) => training.scheduled_dates ?? []).filter((scheduled) => scheduled.date === date);
  const loaded = rows.some(({ load }) => load.kind === 'registered' || load.kind === 'pending' || load.kind === 'skipped');
  if (entries.some((entry) => entry.has_executions || entry.completed) || loaded || localConcluded.has(date)) return 'concluded';
  if (cycles.status === 'loading') return 'loading';
  if (daySource === 'cache' || executionsSource === 'cache' || (cycles.status === 'ok' && cycles.source === 'cache')) return 'unconfirmed';
  if (!trainings.some((training) => training.scheduled_dates !== undefined)) return 'unsupported';
  if (executionsSource !== 'network' || rows.some(({ load }) => load.kind === 'unknown')) return 'unknown_loads';
  return 'removable';
}
