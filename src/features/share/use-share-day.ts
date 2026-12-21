import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { useSession } from '@/features/auth/session';
import { withCalendar } from '@/features/diary/domain/done-dates';
import { useCalendarMonth } from '@/features/diary/queries';
import { useDayDetail } from '@/features/diary/use-day-detail';
import { useDoneDates } from '@/features/diary/use-done-dates';
import { useGarminState } from '@/features/garmin/sync';
import { weekDays, weekMonths } from '@/features/home/domain/week';
import { useToday } from '@/features/home/use-today';
import { usePolarState } from '@/features/profile/polar';
import { dayShare } from '@/features/share/domain/day-share';
import type { ShareData } from '@/features/share/domain/share-data';
import { daysBack, dayWatch } from '@/features/share/domain/watch';
import { useShowName } from '@/features/share/use-show-name';
import { searchWatch, type WatchNotice } from '@/features/share/watch-search';
import { isValidIsoDate, readThrough, shouldRetry, useCycleTrainings } from '@/features/training/queries';
import { watchesView } from '@/features/watches/domain';
import { activitiesSchema, getActivities } from '@/services/endpoints/activities';

export type WatchFetch = {
  available: boolean;
  fetching: boolean;
  /** Why the last search brought nothing, null before one. */
  notice: WatchNotice | null;
  fetch: () => Promise<void>;
};

export type ShareDay =
  | { status: 'invalid' | 'loading' | 'partial' | 'none' }
  | { status: 'error'; retry: () => void }
  | {
      status: 'ready';
      data: ShareData;
      staleSince: number | null;
      retry: () => void;
      watch: WatchFetch;
      showName: boolean;
      saveShowName: (show: boolean) => void;
    };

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
  const [notice, setNotice] = useState<WatchNotice | null>(null);
  const name = useShowName();

  if (detail.status === 'invalid') return { status: 'invalid' };
  const reads = months.length > 1 ? [first, second] : [first];
  if (
    detail.status === 'loading' ||
    reads.some((read) => read.isPending) ||
    cycles.isPending ||
    name.value === null ||
    (days !== null && activities.isPending)
  ) {
    return { status: 'loading' };
  }

  const retry = () => {
    detail.refetch();
    void cycles.refetch();
    reads.forEach((read) => void read.refetch());
    if (days !== null) void activities.refetch();
  };
  if (detail.status === 'error') return { status: 'error', retry };
  if (detail.status === 'none') return { status: 'none' };

  // A month that cannot be read takes no concluded date away, so this screen agrees with the Diário.
  const doneDates = withCalendar(cycleDone, reads.flatMap((read) => read.data?.data.days ?? []));
  const watch = dayWatch(activities.data?.data.physiological_activities ?? [], date, detail.heartRate);
  // Without the loads the app cannot tell whether the day is concluded, nor what was skipped.
  if (detail.loadsFailed) return { status: 'error', retry };
  const share = dayShare({
    date,
    studentName,
    trainingName: detail.trainingType,
    rows: detail.rows,
    free: detail.free,
    completed: detail.heartRate?.completed === true,
    doneDates,
    weekKnown: reads.every((read) => read.data),
    watch,
  });

  if (share.status !== 'ready') return { status: share.status };

  const connected = watchesView(garmin.data, polar.data).kind === 'connected';

  const fetch = async () => {
    if (userId === null) return;
    setFetching(true);
    setNotice(null);
    const found = await searchWatch(userId, async () => {
      // The kcal and the zone come from the calendar, the minutes from the activities: both have to answer.
      const answers = await Promise.all([activities.refetch(), ...reads.map((month) => month.refetch())]);
      return answers.every((read) => !read.isError && read.data?.source === 'network');
    });
    setNotice(found);
    setFetching(false);
  };

  return {
    status: 'ready',
    data: share.data,
    staleSince: detail.source === 'cache' ? detail.fetchedAt : null,
    retry,
    watch: { available: connected && watch === null && days !== null, fetching, notice, fetch },
    showName: name.value!,
    saveShowName: name.save,
  };
}
