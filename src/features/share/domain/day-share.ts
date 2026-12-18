import { NOT_MUSCLES, topLoad } from '@/features/diary/domain/loads';
import type { DayRow } from '@/features/diary/use-day-detail';
import { activityLabel } from '@/features/free-training/domain';
import { weekDays } from '@/features/home/domain/week';
import type { ShareData, WatchData } from '@/features/share/domain/share-data';
import type { FreeRecord } from '@/services/endpoints/diary';

export type DayShareInput = {
  /** YYYY-MM-DD */
  date: string;
  studentName: string | null;
  trainingName: string;
  rows: DayRow[];
  /** Only on a free workout. */
  free?: { record: FreeRecord | null };
  /** The conclusion the server recorded for the date. */
  completed: boolean;
  /** Dates with every exercise concluded, null when nobody can say. */
  doneDates: ReadonlySet<string> | null;
  /** False when a month of the week could not be read: its position would be counted short. */
  weekKnown: boolean;
  watch: WatchData | null;
};

/** `done` can be shared, `partial` has some exercises concluded and not all, `none` has nothing done. */
export type Conclusion = 'done' | 'partial' | 'none';

export type DayShare = { status: 'ready'; data: ShareData } | { status: 'partial' | 'none' };

const isConcluded = (row: DayRow) => row.load.kind === 'registered' || row.load.kind === 'pending';
const setsOf = (row: DayRow) => (row.load.kind === 'registered' || row.load.kind === 'pending' ? row.load.sets : null);

/** The top load passed the one of the previous session. Bodyweight on either side compares with nothing. */
function loadWentUp({ exercise, load }: DayRow): boolean {
  if (load.kind !== 'registered' && load.kind !== 'pending') return false;
  const now = topLoad(load.text);
  const before = topLoad(exercise.last_session_weight);
  return now !== null && before !== null && now > before;
}

/** Position of `date` among the concluded dates of its week; null when it cannot be said (SHARE-13). */
function weekPosition(date: string, done: ReadonlySet<string> | null): number | null {
  if (!done?.has(date)) return null;
  return weekDays(date).filter((day) => day <= date && done.has(day)).length;
}

/**
 * The one rule of the button in the Diário and of the screen behind it (SHARE-01, SHARE-02, SHARE-09): every
 * exercise concluded, by the server, by the count of this device or by what the day shows. Sets do not count.
 */
export function dayConclusion({
  date,
  rows,
  free,
  completed,
  doneDates,
}: Pick<DayShareInput, 'date' | 'rows' | 'free' | 'completed' | 'doneDates'>): Conclusion {
  if (free) return free.record ? 'done' : 'none';
  if (rows.length === 0) return 'none';
  if (completed || doneDates?.has(date) || rows.every(isConcluded)) return 'done';
  return rows.some(isConcluded) ? 'partial' : 'none';
}

/** Turns the day of the Diário into what the art shows. */
export function dayShare(input: DayShareInput): DayShare {
  const conclusion = dayConclusion(input);
  if (conclusion !== 'done') return { status: conclusion };

  const { date, studentName, trainingName, rows, free, doneDates, weekKnown, watch } = input;
  const base = { studentName, date, trainingName, watch, weekPosition: weekKnown ? weekPosition(date, doneDates) : null };

  if (free?.record) {
    return {
      status: 'ready',
      data: { ...base, exerciseCount: 0, setCount: null, muscleGroups: [], loadIncreases: null, activities: free.record.activities.map(activityLabel) },
    };
  }

  // Ticking sets is optional: a total that leaves an exercise out would be smaller than what was done.
  const allTicked = rows.every((row) => (setsOf(row) ?? 0) > 0);
  const muscles = rows.map((row) => row.exercise.category?.trim() ?? '').filter((name) => name && !NOT_MUSCLES.test(name));

  // The groups with more exercises come first, since the art only names the main ones (SHARE-27).
  const perGroup = new Map<string, number>();
  for (const name of muscles) perGroup.set(name, (perGroup.get(name) ?? 0) + 1);

  return {
    status: 'ready',
    data: {
      ...base,
      exerciseCount: rows.length,
      setCount: allTicked ? rows.reduce((sum, row) => sum + setsOf(row)!, 0) : null,
      muscleGroups: [...perGroup.keys()].sort((a, b) => perGroup.get(b)! - perGroup.get(a)!),
      loadIncreases: rows.filter(loadWentUp).length || null,
      activities: null,
    },
  };
}
