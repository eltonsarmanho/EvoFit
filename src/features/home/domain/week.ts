import { longDate, type MonthRef } from '@/features/diary/domain/calendar';
import { addDaysIso } from '@/features/training/domain/dates';

/** `done` concluded, `scheduled` still to come, `incomplete` past with part of it registered, `missed` past with nothing, `today`, `free`. */
export type WeekDayState = 'done' | 'scheduled' | 'incomplete' | 'missed' | 'today' | 'free';

export type WeekDay = {
  date: string;
  state: WeekDayState;
  /** Only on `today`: it has a training. */
  planned?: true;
  /** Only on `done`: it is today. */
  current?: true;
};

export type WeekSummary = {
  days: WeekDay[];
  /** Days of the week with a training, one per day however many entries name it. */
  scheduledCount: number;
  /** Concluded days; `null` when the server did not say which are concluded (HOME-09). */
  doneCount: number | null;
};

/** The seven days, Sunday to Saturday, of the week that holds `today` (`YYYY-MM-DD`), by calendar arithmetic (HOME-07). */
export function weekDays(today: string): string[] {
  const [year, month, day] = today.split('-').map(Number);
  const start = addDaysIso(today, -new Date(year, month - 1, day).getDay());
  return Array.from({ length: 7 }, (_, index) => addDaysIso(start, index));
}

/** The distinct months a week touches, in order: one, or two when it crosses a month end (HOME-10). */
export function weekMonths(days: readonly string[]): MonthRef[] {
  const months: MonthRef[] = [];
  for (const date of days) {
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    if (!months.some((seen) => seen.year === year && seen.month === month)) months.push({ year, month });
  }
  return months;
}

/**
 * State of each day and the totals (HOME-08, HOME-09, HOME-11). `scheduled` is every date with a training,
 * repeats included: a day counts once. A concluded day counts as scheduled, since its conclusion proves the
 * training. With `done` null nothing is `done`, `incomplete` or `missed`.
 */
export function weekSummary({
  days,
  today,
  scheduled,
  done,
  started = new Set(),
}: {
  days: readonly string[];
  today: string;
  scheduled: Iterable<string>;
  done: ReadonlySet<string> | null;
  /** Dates with any exercise registered. */
  started?: ReadonlySet<string>;
}): WeekSummary {
  const planned = new Set(scheduled);
  const week = days.map((date): WeekDay => {
    if (done?.has(date)) return date === today ? { date, state: 'done', current: true } : { date, state: 'done' };
    if (date === today) return planned.has(date) ? { date, state: 'today', planned: true } : { date, state: 'today' };
    if (!planned.has(date)) return { date, state: 'free' };
    if (date > today || !done) return { date, state: 'scheduled' };
    return { date, state: started.has(date) ? 'incomplete' : 'missed' };
  });
  const doneCount = done ? week.filter((day) => day.state === 'done').length : null;
  const scheduledCount = week.filter((day) => day.state === 'done' || planned.has(day.date)).length;
  return { days: week, scheduledCount, doneCount };
}

/** "sexta-feira, 11 de dezembro": the long date without the year. */
export const shortDate = (iso: string) => longDate(iso).replace(/ de \d{4}$/, '');
