import { useQuery } from '@tanstack/react-query';

import { readThrough, shouldRetry } from '@/features/training/queries';
import {
  calendarMonthSchema,
  executionsSchema,
  getCalendarMonth,
  getExecutions,
} from '@/services/endpoints/diary';

/** Query keys: months and ids only, never a token or a load (DIARY-26). */
export const diaryKeys = {
  calendar: (year: number, month: number) => ['calendar', year, month] as const,
  executions: (scheduleId: number) => ['executions', scheduleId] as const,
};

/** Key of the stored copy of a month, `calendar:YYYY-MM` (DIARY-35). */
export function calendarCacheKey(year: number, month: number): string {
  return `calendar:${year}-${String(month).padStart(2, '0')}`;
}

/** Key of the stored copy of a schedule's executions (DIARY-35). */
export function executionsCacheKey(scheduleId: number): string {
  return `executions:${scheduleId}`;
}

/**
 * One month of the calendar. The key carries the month, so a late answer of another month fills its
 * own entry and never replaces the one on screen (DIARY-04). `networkMode: 'always'` keeps the query
 * running offline so the stored copy can be read (DIARY-36).
 */
export function useCalendarMonth(year: number, month: number, enabled = true) {
  return useQuery({
    queryKey: diaryKeys.calendar(year, month),
    queryFn: () => readThrough(calendarCacheKey(year, month), calendarMonthSchema, () => getCalendarMonth(year, month)),
    enabled,
    networkMode: 'always',
    retry: shouldRetry,
  });
}

/** Executions of a schedule; without the id nothing is requested (DIARY-15). */
export function useExecutions(scheduleId: number | undefined) {
  return useQuery({
    queryKey: diaryKeys.executions(scheduleId ?? 0),
    queryFn: () =>
      readThrough(executionsCacheKey(scheduleId as number), executionsSchema, () => getExecutions(scheduleId as number)),
    enabled: scheduleId !== undefined,
    networkMode: 'always',
    retry: shouldRetry,
  });
}
