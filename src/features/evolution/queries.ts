import { useQuery } from '@tanstack/react-query';

import { readThrough, shouldRetry } from '@/features/training/queries';
import { bodyHistorySchema, getBodyHistory } from '@/services/endpoints/body-composition';
import {
  getIntensity,
  getLoadSeries,
  getWeeklyLoad,
  intensitySchema,
  loadSeriesSchema,
  weeklyLoadSchema,
} from '@/services/endpoints/charts';

/** Periods offered to the student, in days; the first is the default (EVO-01). */
export const PERIODS = [7, 30, 90] as const;
export const DEFAULT_PERIOD = 30;

/** Query keys: the chart and the period only, never a value of the student (EVO-05, EVO-17). */
export const evolutionKeys = {
  load: (days: number) => ['charts', 'load', days] as const,
  intensity: (days: number) => ['charts', 'intensity', days] as const,
  weekly: (days: number) => ['charts', 'weekly', days] as const,
  body: ['body-composition', 'history'] as const,
};

/** Key of the stored copy of the body composition history (EVO-18). */
export const BODY_CACHE_KEY = 'body-composition:history';

/** Key of the stored copy, `charts:<endpoint>:<days>` (EVO-18). */
export function chartCacheKey(endpoint: 'calories-over-time' | 'intensity-distribution' | 'training-load', days: number): string {
  return `charts:${endpoint}:${days}`;
}

/*
 * No `keepPreviousData`: the key carries the period, so data of another period never fills this one.
 * The screen decides to keep its last content until the new answer arrives (EVO-05).
 * `networkMode: 'always'` keeps the query running offline so the stored copy can be read (EVO-18).
 */

/** Acute and chronic load by day, with the ACWR status of the server (EVO-02). */
export function useLoadSeries(days: number) {
  return useQuery({
    queryKey: evolutionKeys.load(days),
    queryFn: ({ signal }) => readThrough(chartCacheKey('calories-over-time', days), loadSeriesSchema, () => getLoadSeries(days), signal),
    networkMode: 'always',
    retry: shouldRetry,
  });
}

/** Sessions per heart-rate zone (EVO-03). */
export function useIntensity(days: number) {
  return useQuery({
    queryKey: evolutionKeys.intensity(days),
    queryFn: ({ signal }) => readThrough(chartCacheKey('intensity-distribution', days), intensitySchema, () => getIntensity(days), signal),
    networkMode: 'always',
    retry: shouldRetry,
  });
}

/** TRIMP per zone, by week (EVO-04). */
export function useWeeklyLoad(days: number) {
  return useQuery({
    queryKey: evolutionKeys.weekly(days),
    queryFn: ({ signal }) => readThrough(chartCacheKey('training-load', days), weeklyLoadSchema, () => getWeeklyLoad(days), signal),
    networkMode: 'always',
    retry: shouldRetry,
  });
}

/** Body composition measurements, with the trend and change of the server (EVO-08). Values never reach the key. */
export function useBodyHistory() {
  return useQuery({
    queryKey: evolutionKeys.body,
    queryFn: ({ signal }) => readThrough(BODY_CACHE_KEY, bodyHistorySchema, () => getBodyHistory(), signal),
    networkMode: 'always',
    retry: shouldRetry,
  });
}

/** The three chart reads of the Treino view, for one period (EVO-05). */
export function useTrainingReads(days: number) {
  return { load: useLoadSeries(days), intensity: useIntensity(days), weekly: useWeeklyLoad(days) };
}
export type TrainingReads = ReturnType<typeof useTrainingReads>;
