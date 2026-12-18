import type { WatchData } from '@/features/share/domain/share-data';
import type { Activity } from '@/services/endpoints/activities';
import type { CalendarDay } from '@/services/endpoints/diary';

const ZONE = /^Zona ([0-5])$/;

/** The days `raw-data` has to go back to reach `date`, or null when the server cannot (future or over a year). */
export function daysBack(date: string, today: string): number | null {
  const days = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
  // One more, as the server counts from its own today.
  return days >= 0 && days < 365 ? days + 1 : null;
}

/**
 * What the watch adds to the workout of `date`, the same the Diário day shows (SHARE-24, SHARE-25): the calories
 * and the zone of the day, whatever the sport recorded on the watch. The calendar has no duration, so the minutes
 * come from the activity it read: the same calories, and the same average and peak when the day has them.
 */
export function dayWatch(activities: readonly Activity[], date: string, day: CalendarDay | null): WatchData | null {
  if (!day) return null;
  const read = activities.filter(
    (activity) =>
      activity.date === date &&
      activity.calories === (day.calories ?? 0) &&
      (!(day.avg_hr && day.max_hr) || (activity.hr_avg === day.avg_hr && activity.hr_max === day.max_hr)),
  );
  const zone = ZONE.exec(day.intensity_zone ?? '')?.[1];
  const watch: WatchData = {
    minutes: Math.round(Math.max(0, ...read.map((activity) => activity.duration)) / 60) || null,
    calories: Math.round(day.calories ?? 0) || null,
    zone: zone === undefined ? null : Number(zone),
  };
  return watch.minutes || watch.calories || watch.zone !== null ? watch : null;
}
