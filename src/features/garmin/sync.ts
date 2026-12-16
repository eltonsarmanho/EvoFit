import { useQuery } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { sessionManager, useSession } from '@/features/auth/session';
import { chartCacheKey, PERIODS } from '@/features/evolution/queries';
import { connectionOf } from '@/features/garmin/domain';
import { getLocalDb } from '@/features/training/outbox';
import { shouldRetry } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import { disconnectGarmin, getGarminState, syncGarminActivities, type GarminState } from '@/services/endpoints/garmin';
import { deleteResponse, getResponse, putResponse } from '@/services/local-store/response-cache-repo';
import { queryClient } from '@/services/query/query-client';

export const garminKeys = { state: ['garmin', 'state'] as const };

/** Row of `response_cache` whose `fetched_at` is this device's last sync attempt (GARM-11). */
export const ATTEMPT_KEY = 'garmin:last-attempt';

const CHARTS = ['calories-over-time', 'intensity-distribution', 'training-load'] as const;

export type SyncPhase = 'idle' | 'syncing' | 'done' | 'failed' | 'no_profile';
type SyncStatus = { phase: SyncPhase; newCount: number };
const IDLE: SyncStatus = { phase: 'idle', newCount: 0 };

/** `run` numbers the calls: only the latest one may write its result. */
const store = createStore<SyncStatus & { userId: string | null; run: number }>(() => ({ ...IDLE, userId: null, run: 0 }));

function currentUserId(): string | null {
  const current = sessionManager.getCurrent();
  return current ? String(current.session.user.id) : null;
}

/** Plain read for tests and non-React code. */
export function garminSyncStatus(): SyncStatus {
  const { userId, phase, newCount } = store.getState();
  return userId !== null && userId === currentUserId() ? { phase, newCount } : IDLE;
}

/** Forgets the last result and drops the one still on its way (after disconnecting). */
export function resetGarminSync(): void {
  store.setState({ ...IDLE, userId: null, run: store.getState().run + 1 });
}

export async function readLastAttempt(userId: string): Promise<number | null> {
  const row = await getResponse(getLocalDb(), userId, ATTEMPT_KEY).catch(() => null);
  return row?.fetchedAt ?? null;
}

/** New activities change the charts: the stored copies go and the views reload (GARM-15, PROF-16). */
export async function refreshCharts(userId: string): Promise<void> {
  // A read still on its way carries the data from before: keep it off the screen and the stored copy.
  await queryClient.cancelQueries({ queryKey: ['charts'] });
  for (const days of PERIODS) {
    for (const chart of CHARTS) {
      await deleteResponse(getLocalDb(), userId, chartCacheKey(chart, days)).catch(() => undefined);
    }
  }
  void queryClient.invalidateQueries({ queryKey: ['charts'], refetchType: 'all' }).catch(() => undefined);
}

/** Students with a call on its way: one at a time holds even after the result was forgotten (GARM-12). */
const running = new Set<string>();

/**
 * Syncs the watch of `userId`. The progress lives in a store read by the card and the screen; it never throws.
 * A result that arrives after another student signed in is dropped (GARM-16).
 */
export async function syncGarmin(userId: string): Promise<void> {
  if (running.has(userId) || currentUserId() !== userId) return;
  running.add(userId);
  try {
    await sync(userId);
  } finally {
    running.delete(userId);
  }
}

async function sync(userId: string): Promise<void> {
  const run = store.getState().run + 1;
  store.setState({ userId, run, phase: 'syncing', newCount: 0 });
  const finish = (phase: SyncPhase, newCount = 0) => {
    if (store.getState().run === run) store.setState({ phase, newCount });
  };
  /** A refusal may mean the watch changed elsewhere: read the state again to know what to tell. */
  const settle = async (whenConnected: SyncPhase) => {
    const state = await queryClient
      .fetchQuery({ queryKey: garminKeys.state, queryFn: getGarminState, staleTime: 0 })
      .catch(() => null);
    if (currentUserId() !== userId) return finish('idle');
    finish(state === null ? 'failed' : connectionOf(state) === 'connected' ? whenConnected : 'idle');
  };

  await putResponse(getLocalDb(), userId, ATTEMPT_KEY, null, Date.now()).catch(() => undefined);
  if (currentUserId() !== userId) return finish('idle');
  try {
    const result = await syncGarminActivities();
    if (currentUserId() !== userId) return finish('idle');
    if (!result.success) return await settle('failed');
    if (result.saved + result.updated > 0) await refreshCharts(userId);
    void queryClient.invalidateQueries({ queryKey: garminKeys.state }).catch(() => undefined);
    finish('done', result.saved);
  } catch (error) {
    if (currentUserId() !== userId) return finish('idle');
    if (!(error instanceof AppApiError && error.kind === 'http' && error.status === 404)) return finish('failed');
    // 404 with the watch still connected means the student has no profile.
    await settle('no_profile');
  }
}

export type DropResult = 'none' | 'dropped' | 'failed';

/**
 * Disconnects the Garmin when another watch was just connected (WATCH-08). The server is asked first, so a login it
 * does not have is left alone (`none`). Anything that stops the check or the call is `failed` and never retried.
 */
export async function dropGarmin(): Promise<DropResult> {
  const state = await queryClient
    .fetchQuery({ queryKey: garminKeys.state, queryFn: getGarminState, staleTime: 0 })
    .catch(() => null);
  if (state === null) return 'failed';
  if (connectionOf(state) === 'disconnected') return 'none';
  try {
    await disconnectGarmin();
  } catch {
    return 'failed';
  }
  resetGarminSync();
  queryClient.setQueryData<GarminState>(garminKeys.state, (old) => old && { ...old, has_credentials: false });
  void queryClient.invalidateQueries({ queryKey: garminKeys.state }).catch(() => undefined);
  return 'dropped';
}

/** Progress of the signed-in student's sync, for the card and the screen. */
export function useGarminSync(): SyncStatus {
  const userId = useSession((state) => (state.status === 'authenticated' ? String(state.session.user.id) : null));
  const mine = useStore(store, (state) => state.userId !== null && state.userId === userId);
  const phase = useStore(store, (state) => state.phase);
  const newCount = useStore(store, (state) => state.newCount);
  return mine ? { phase, newCount } : IDLE;
}

/** Connection state; no stored copy, because an old one would sync a watch that is gone. */
export function useGarminState() {
  return useQuery({ queryKey: garminKeys.state, queryFn: getGarminState, retry: shouldRetry });
}
