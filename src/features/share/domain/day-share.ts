import { NOT_MUSCLES, topLoad } from '@/features/diary/domain/loads';
import type { DayRow } from '@/features/diary/use-day-detail';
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
  watch: WatchData | null;
};

/** `partial` has some exercises concluded and not all, `none` has nothing done. Only `ready` can be shared. */
export type DayShare = { status: 'ready'; data: ShareData } | { status: 'partial' } | { status: 'none' };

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

/** Turns the day of the Diário into what the art shows (SHARE-01, SHARE-02, SHARE-09). */
export function dayShare({ date, studentName, trainingName, rows, free, completed, doneDates, watch }: DayShareInput): DayShare {
  const base = { studentName, date, trainingName, watch, weekPosition: weekPosition(date, doneDates) };

  if (free) {
    if (!free.record) return { status: 'none' };
    return {
      status: 'ready',
      data: { ...base, exerciseCount: 0, setCount: null, muscleGroups: [], loadIncreases: null, activities: free.record.activities },
    };
  }

  const concluded = completed || doneDates?.has(date) || rows.every(isConcluded);
  if (rows.length === 0 || !concluded) return { status: rows.some(isConcluded) ? 'partial' : 'none' };

  // Ticking sets is optional: a total that leaves an exercise out would be smaller than what was done.
  const allTicked = rows.every((row) => (setsOf(row) ?? 0) > 0);
  const muscles = rows.map((row) => row.exercise.category?.trim() ?? '').filter((name) => name && !NOT_MUSCLES.test(name));

  return {
    status: 'ready',
    data: {
      ...base,
      exerciseCount: rows.length,
      setCount: allTicked ? rows.reduce((sum, row) => sum + setsOf(row)!, 0) : null,
      muscleGroups: [...new Set(muscles)],
      loadIncreases: rows.filter(loadWentUp).length || null,
      activities: null,
    },
  };
}
