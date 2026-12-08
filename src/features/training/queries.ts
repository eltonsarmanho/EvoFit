import { useQuery } from '@tanstack/react-query';
import type { ZodType } from 'zod';

import { sessionManager } from '@/features/auth/session';
import { getLocalDb } from '@/features/training/outbox';
import { AppApiError } from '@/services/api/errors';
import {
  availableTrainingsSchema,
  cycleTrainingsSchema,
  dayExercisesSchema,
  getAvailableTrainings,
  getCycleTrainings,
  getDayExercises,
  type CycleTrainings,
  type DayExercises,
} from '@/services/endpoints/diary';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

/** Where a read came from: the server just now, or the copy kept on the device (TRAIN-21). */
export type Sourced<T> = { data: T; source: 'network' | 'cache'; fetchedAt: number };

/** Query keys: ids and dates only, never a token (TRAIN-38). */
export const trainingKeys = {
  exercises: (date: string) => ['exercises', date] as const,
  cycleTrainings: ['cycle-trainings'] as const,
  available: (date: string) => ['available', date] as const,
};

/** Key of the stored copy in `response_cache` (design: Data Models). */
export function exercisesCacheKey(date: string): string {
  return `exercises:${date}`;
}

export const CYCLE_TRAININGS_CACHE_KEY = 'cycle-trainings';

export function availableCacheKey(date: string): string {
  return `available:${date}`;
}

/** A real calendar date written `YYYY-MM-DD` (TRAIN-02). */
export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function currentUserId(): string | null {
  const current = sessionManager.getCurrent();
  return current ? String(current.session.user.id) : null;
}

/** Network down, timeout or a server failure: the cases where a stored copy may stand in (TRAIN-21, TRAIN-55). */
export function canFallBack(error: unknown): boolean {
  return error instanceof AppApiError && (error.kind === 'network' || (error.kind === 'http' && (error.status ?? 0) >= 500));
}

/** Only transient failures are repeated; a 4xx, a 404 included, never is. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < 2 && canFallBack(error);
}

/**
 * Network first. A success is stored for the current user; a transient failure serves that user's
 * stored copy (marked `cache`); with no copy the error goes on. Responses that fail validation
 * never reach the cache or the screen (design: Leituras com fallback). With a `signal`, a cancelled read is not
 * stored, so it cannot bring back what was changed meanwhile.
 */
export async function readThrough<T>(
  key: string,
  schema: ZodType<T>,
  fetcher: () => Promise<T>,
  signal?: AbortSignal,
): Promise<Sourced<T>> {
  const userId = currentUserId();
  // Dated when asked: an answer that arrives late tells nothing about what happened meanwhile (TOG-09).
  const fetchedAt = Date.now();
  try {
    const data = await fetcher();
    if (userId !== null && !signal?.aborted) {
      try {
        await putResponse(getLocalDb(), userId, key, data, fetchedAt);
      } catch {
        // the copy is a convenience: failing to keep it never fails a good read
      }
    }
    return { data, source: 'network', fetchedAt };
  } catch (error) {
    if (userId === null || !canFallBack(error)) throw error;
    try {
      const stored = await getResponse(getLocalDb(), userId, key);
      const parsed = stored ? schema.safeParse(stored.body) : null;
      if (stored && parsed?.success) return { data: parsed.data, source: 'cache', fetchedAt: stored.fetchedAt };
    } catch {
      // unreadable copy: report the original failure
    }
    throw error;
  }
}

export type DayExercisesResult =
  | { status: 'invalid' }
  | { status: 'none' }
  | ({ status: 'ok' } & Sourced<DayExercises>);

async function loadDay(date: string): Promise<DayExercisesResult> {
  if (!isValidIsoDate(date)) return { status: 'invalid' };
  try {
    const read = await readThrough(exercisesCacheKey(date), dayExercisesSchema, () => getDayExercises(date));
    return { status: 'ok', ...read };
  } catch (error) {
    if (error instanceof AppApiError && error.kind === 'http' && error.status === 404) return { status: 'none' };
    throw error;
  }
}

/**
 * The workout of `date` (TRAIN-01..03, TRAIN-21, TRAIN-22). `networkMode: 'always'` keeps the query
 * running offline, otherwise TanStack would pause it and the stored copy would never be read.
 */
export function useDayExercises(date: string) {
  return useQuery({
    queryKey: trainingKeys.exercises(date),
    queryFn: () => loadDay(date),
    networkMode: 'always',
    retry: shouldRetry,
  });
}

export type CycleTrainingsResult = { status: 'ok' | 'empty' } & Sourced<CycleTrainings>;

/** Active cycles and their trainings; no active cycle resolves `empty` (TRAIN-52, TRAIN-54..56). */
export function useCycleTrainings() {
  return useQuery({
    queryKey: trainingKeys.cycleTrainings,
    queryFn: async (): Promise<CycleTrainingsResult> => {
      const read = await readThrough(CYCLE_TRAININGS_CACHE_KEY, cycleTrainingsSchema, getCycleTrainings);
      return { status: read.data.length === 0 ? 'empty' : 'ok', ...read };
    },
    networkMode: 'always',
    retry: shouldRetry,
  });
}

/** Trainings that can be scheduled on `date` and the one already scheduled (TRAIN-57). */
export function useAvailableTrainings(date: string) {
  return useQuery({
    queryKey: trainingKeys.available(date),
    queryFn: () => readThrough(availableCacheKey(date), availableTrainingsSchema, () => getAvailableTrainings(date)),
    enabled: isValidIsoDate(date),
    networkMode: 'always',
    retry: shouldRetry,
  });
}

function localIsoDate(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Warms the stored copy of today's workout for `userId` so it opens without signal (TRAIN-20).
 * A 404 (nothing scheduled) and any other failure are ignored: this is a background convenience.
 */
export async function prefetchToday(userId: string): Promise<void> {
  const date = localIsoDate(new Date());
  const askedAt = Date.now();
  try {
    const data = await getDayExercises(date);
    await putResponse(getLocalDb(), userId, exercisesCacheKey(date), data, askedAt);
  } catch {
    // nothing to keep; the screen reads the network or whatever is already stored
  }
}
