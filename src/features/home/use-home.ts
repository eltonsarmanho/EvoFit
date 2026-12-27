import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';

import { withCalendar } from '@/features/diary/domain/done-dates';
import { diaryKeys, useCalendarMonth } from '@/features/diary/queries';
import { useDoneDates } from '@/features/diary/use-done-dates';
import { recentWorkouts, type RecentWorkout } from '@/features/home/domain/recent';
import { nextWorkout, todayState, type ReadStatus, type TodayState } from '@/features/home/domain/today';
import { weekDays, weekMonths, weekSummary, type WeekSummary } from '@/features/home/domain/week';
import { useToday } from '@/features/home/use-today';
import { localIsoDate } from '@/features/training/domain/dates';
import { trainingKeys, useCycleTrainings } from '@/features/training/queries';
import { useLocalConcludedDates } from '@/features/training/use-local-concluded-dates';

type MonthRead = ReturnType<typeof useCalendarMonth>;

/** A block is ready when every read it needs has data, in error when one failed with none, else loading. */
function blockStatus(reads: MonthRead[]): ReadStatus {
  if (reads.every((read) => read.data)) return 'ready';
  return reads.some((read) => !read.data && read.isError) ? 'error' : 'loading';
}

/**
 * Data of the Início, composed from the diary and cycle reads the app already has (HOME-19: nothing of the
 * day's exercises or executions). `today` and the week follow the clock (HOME-16); `stale` is the age of the
 * oldest stored copy in use, or `null` when every read came from the server (HOME-14).
 */
export function useHome() {
  const queryClient = useQueryClient();
  const today = useToday();
  const days = useMemo(() => weekDays(today), [today]);
  const months = useMemo(() => weekMonths(days), [days]);
  const first = useCalendarMonth(months[0].year, months[0].month);
  // A week inside one month needs one read only: the second stays off (HOME-10).
  const second = useCalendarMonth(months[1]?.year ?? 0, months[1]?.month ?? 0, months.length > 1);
  const cycles = useCycleTrainings();
  const cycleDone = useDoneDates();
  const localConcluded = useLocalConcludedDates();

  const weekReads = months.length > 1 ? [first, second] : [first];
  const todayRead = months.length > 1 && Number(today.slice(5, 7)) === months[1].month ? second : first;
  // The concluded dates come from the cycles: until they answer (or fail) nothing is asserted about the day (HOME-05).
  const cyclesPending = cycles.isPending;
  const todayStatus: ReadStatus = cyclesPending ? 'loading' : blockStatus([todayRead]);
  const weekStatus: ReadStatus = cyclesPending ? 'loading' : blockStatus(weekReads);

  const cyclesData = cycles.data?.data;
  // Dates registered here, or on the server and known to be unfinished: those are continued, not started.
  const started = new Set(localConcluded);
  for (const cycle of cyclesData ?? []) {
    for (const training of cycle.trainings) {
      for (const entry of training.scheduled_dates ?? []) {
        if (entry.has_executions && entry.completed === false) started.add(entry.date);
      }
    }
  }
  // Only the days of the month each read was asked for; a stray date of another month is ignored.
  const calendarDays = weekReads.flatMap((read, index) => {
    const prefix = `${months[index].year}-${String(months[index].month).padStart(2, '0')}-`;
    return (read.data?.data.days ?? []).filter((day) => day.date.startsWith(prefix));
  });

  const done = withCalendar(cycleDone, calendarDays);

  const todayCard: TodayState = todayState({
    today,
    status: todayStatus,
    day: calendarDays.find((day) => day.date === today),
    done,
    started,
  });

  const week: WeekSummary | null =
    weekStatus === 'ready'
      ? weekSummary({
          days,
          today,
          scheduled: calendarDays.filter((day) => day.scheduled_training).map((day) => day.date),
          done,
          started,
        })
      : null;

  const next = nextWorkout(cyclesData, today);
  // What the workout of today has, from the structure already read: nothing of the day itself (HOME-19).
  const todayTraining = cyclesData
    ?.flatMap((cycle) => cycle.trainings)
    .find((training) => training.scheduled_dates?.some((entry) => entry.date === today));
  const recent: RecentWorkout[] | null = recentWorkouts(cyclesData, done, today);

  const copies = [...weekReads, cycles].flatMap((read) => (read.data?.source === 'cache' ? [read.data.fetchedAt] : []));
  const stale = copies.length > 0 ? Math.min(...copies) : null;

  /** Reloads the months of the week and the cycles; settles when all end, failed ones included (HOME-15). */
  const refresh = async () => {
    await Promise.allSettled([first.refetch(), months.length > 1 ? second.refetch() : null, cycles.refetch()]);
  };
  const retry = () => void refresh();

  // Coming back to the tab reloads the concluded dates and the month of today; the first focus is the mount.
  const mounted = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!mounted.current) {
        mounted.current = true;
        return;
      }
      const now = localIsoDate(new Date());
      void queryClient.invalidateQueries({ queryKey: trainingKeys.cycleTrainings });
      void queryClient.invalidateQueries({ queryKey: diaryKeys.calendar(Number(now.slice(0, 4)), Number(now.slice(5, 7))) });
    }, [queryClient]),
  );

  return { today, week, todayCard, todayTraining, next, recent, status: { today: todayStatus, week: weekStatus }, stale, refresh, retry };
}
