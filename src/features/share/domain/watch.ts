import type { WatchData } from '@/features/share/domain/share-data';
import type { Activity } from '@/services/endpoints/activities';
import type { CalendarDay } from '@/services/endpoints/diary';

/** `strength_training` on the Garmin, `STRENGTH_TRAINING` on the Polar. */
const STRENGTH = /strength/i;
const ZONE = /^Zona ([0-5])$/;

/** The days `raw-data` has to go back to reach `date`, or null when the server cannot (future or over a year). */
export function daysBack(date: string, today: string): number | null {
  const days = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
  // One more, as the server counts from its own today.
  return days >= 0 && days < 365 ? days + 1 : null;
}

/**
 * What the watch adds to the workout of `date`: its strength activity, the longest one when there are more
 * (SHARE-24, SHARE-25). The zone is the one the calendar computed, only when the calendar read this same
 * activity (same average and peak), so another sport never lends its zone and the app repeats no rule.
 */
export function dayWatch(activities: readonly Activity[], date: string, day: CalendarDay | null): WatchData | null {
  const [chosen] = activities
    .filter((activity) => activity.date === date && STRENGTH.test(activity.sport))
    .sort((a, b) => b.duration - a.duration);
  if (!chosen) return null;

  const same = chosen.hr_avg > 0 && day?.avg_hr === chosen.hr_avg && day.max_hr === chosen.hr_max;
  const zone = same ? ZONE.exec(day.intensity_zone ?? '')?.[1] : undefined;
  const watch: WatchData = {
    minutes: Math.round(chosen.duration / 60) || null,
    calories: Math.round(chosen.calories) || null,
    zone: zone === undefined ? null : Number(zone),
  };
  return watch.minutes || watch.calories || watch.zone !== null ? watch : null;
}
