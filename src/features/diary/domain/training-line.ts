import { zoneName } from '@/features/evolution/domain/copy';
import { FREE_HINT } from '@/features/free-training/domain';
import type { CycleTraining } from '@/services/endpoints/diary';

const DAY_MS = 86_400_000;
const ZONE = /^Zona ([0-5])$/;

/** Whole days between two `YYYY-MM-DD` dates, without a time zone in the way. */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

function doneAgo(days: number): string {
  if (days === 0) return 'feito hoje';
  return `feito há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

/**
 * The line under a training in a list: how many exercises, when it was last concluded and, when the day of that time
 * has one, the heart zone (UXS-18). `zones` maps a date to the `intensity_zone` of the calendar.
 */
export function trainingLine(training: CycleTraining, today: string, zones: ReadonlyMap<string, string>): string {
  if (training.free) return FREE_HINT;
  const count = `${training.exercise_count} ${training.exercise_count === 1 ? 'exercício' : 'exercícios'}`;
  // An older server does not send the dates: nothing can be said about the last time.
  if (!training.scheduled_dates) return count;
  const last = training.scheduled_dates
    .filter((entry) => entry.completed && entry.date <= today)
    .map((entry) => entry.date)
    .sort()
    .at(-1);
  if (!last) return `${count} · ainda não feito`;
  const zone = ZONE.exec(zones.get(last) ?? '');
  const parts = [count, doneAgo(daysBetween(last, today))];
  if (zone) parts.push(`Z${zone[1]} ${zoneName(Number(zone[1])).toLowerCase()}`);
  return parts.join(' · ');
}
