import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { useSession } from '@/features/auth/session';
import { withCalendar } from '@/features/diary/domain/done-dates';
import { useCalendarMonth } from '@/features/diary/queries';
import { useDayDetail } from '@/features/diary/use-day-detail';
import { useDoneDates } from '@/features/diary/use-done-dates';
import { useGarminState } from '@/features/garmin/sync';
import { autoSyncGarmin } from '@/features/garmin/use-garmin-auto-sync';
import { weekDays, weekMonths } from '@/features/home/domain/week';
import { useToday } from '@/features/home/use-today';
import { autoSyncPolar, usePolarState } from '@/features/profile/polar';
import { dayShare } from '@/features/share/domain/day-share';
import type { ShareData } from '@/features/share/domain/share-data';
import { daysBack, dayWatch } from '@/features/share/domain/watch';
import { isValidIsoDate, readThrough, shouldRetry, useCycleTrainings } from '@/features/training/queries';
import { watchesView } from '@/features/watches/domain';
import { activitiesSchema, getActivities } from '@/services/endpoints/activities';

export type WatchFetch = { available: boolean; fetching: boolean; searched: boolean; fetch: () => Promise<void> };

export type ShareDay =
  | { status: 'invalid' | 'loading' | 'partial' | 'none' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; data: ShareData; staleSince: number | null; retry: () => void; watch: WatchFetch };

/**
 * The watch activities of one date, kept as `activities:<date>` so the art still has them offline. Only that
 * date is stored. A read that fails leaves the art without the watch, never without the workout.
 */
function useDayActivities(date: string, days: number | null) {
  return useQuery({
    queryKey: ['activities', date],
    queryFn: () =>
      readThrough(`activities:${date}`, activitiesSchema, async () => {
        const all = await getActivities(days!);
        return { physiological_activities: all.physiological_activities.filter((item) => item.date === date) };
      }),
    enabled: days !== null,
    networkMode: 'always',
    retry: shouldRetry,
  });
}

/**
 * The art of one day, composed from the reads the Diário already has plus the watch activities (SHARE-10).
 * The calendar of each month the week touches completes the concluded dates of the active cycles.
 */
export function useShareDay(date: string): ShareDay {
  const valid = isValidIsoDate(date);
  const userId = useSession((state) => (state.status === 'authenticated' ? String(state.session.user.id) : null));
  const studentName = useSession((state) => (state.status === 'authenticated' ? state.session.user.name : null));
  const detail = useDayDetail(date);

  const months = valid ? weekMonths(weekDays(date)) : [];
  const first = useCalendarMonth(months[0]?.year ?? 0, months[0]?.month ?? 0, valid);
  const second = useCalendarMonth(months[1]?.year ?? 0, months[1]?.month ?? 0, months.length > 1);
  const cycles = useCycleTrainings();
  const cycleDone = useDoneDates();

  const today = useToday();
  const days = valid ? daysBack(date, today) : null;
  const activities = useDayActivities(date, days);

  const garmin = useGarminState();
  const polar = usePolarState();
  const [fetching, setFetching] = useState(false);
  const [searched, setSearched] = useState(false);

  if (detail.status === 'invalid') return { status: 'invalid' };
  const reads = months.length > 1 ? [first, second] : [first];
  if (
    detail.status === 'loading' ||
    reads.some((read) => read.isPending) ||
    cycles.isPending ||
    (days !== null && activities.isPending)
  ) {
    return { status: 'loading' };
  }

  const retry = () => {
    detail.refetch();
    void cycles.refetch();
    reads.forEach((read) => void read.refetch());
  };
  if (detail.status === 'error') return { status: 'error', retry };
  if (detail.status === 'none') return { status: 'none' };

  // A week with a month missing would be counted short.
  const doneDates = reads.every((read) => read.data)
    ? withCalendar(cycleDone, reads.flatMap((read) => read.data!.data.days))
    : null;
  const watch = dayWatch(activities.data?.data.physiological_activities ?? [], date, detail.heartRate);
  const share = dayShare({
    date,
    studentName,
    trainingName: detail.trainingType,
    rows: detail.rows,
    free: detail.free,
    completed: detail.heartRate?.completed === true,
    doneDates,
    watch,
  });

  if (share.status !== 'ready') {
    // Without the loads the app cannot tell whether the day is concluded.
    return detail.loadsFailed ? { status: 'error', retry } : { status: share.status };
  }

  const connected = watchesView(garmin.data, polar.data).kind === 'connected';

  /** Syncs the connected watches, skipping the one hour wait, and reads the activity again (SHARE-26). */
  const fetch = async () => {
    if (userId === null) return;
    setFetching(true);
    setSearched(false);
    await Promise.allSettled([autoSyncGarmin(userId, true), autoSyncPolar(userId, true)]);
    await Promise.allSettled([activities.refetch(), ...reads.map((read) => read.refetch())]);
    setFetching(false);
    setSearched(true);
  };

  return {
    status: 'ready',
    data: share.data,
    staleSince: detail.source === 'cache' ? detail.fetchedAt : null,
    retry,
    watch: { available: connected && watch === null && days !== null, fetching, searched, fetch },
  };
}
