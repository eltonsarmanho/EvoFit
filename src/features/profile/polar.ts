import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { isRunningInExpoGo } from 'expo';
import { getBundleOrigin } from 'expo/internal/bundle-origin';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { sessionManager, useSession } from '@/features/auth/session';
import { syncIsDue } from '@/features/garmin/domain';
import { dropGarmin, refreshCharts, type DropResult } from '@/features/garmin/sync';
import { getLocalDb } from '@/features/training/outbox';
import { isOnline } from '@/features/training/connectivity';
import { shouldRetry } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import {
  completePolarConnection,
  disconnectPolar,
  getPolarState,
  startPolarConnection,
  syncPolarActivities,
  type PolarState,
} from '@/services/endpoints/polar';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';
import { queryClient } from '@/services/query/query-client';

export const polarKeys = { state: ['polar', 'state'] as const };
/** Row of `response_cache` whose `fetched_at` is this device's last sync attempt (POL-16). */
export const POLAR_ATTEMPT_KEY = 'polar:last-attempt';

export function usePolarState() {
  return useQuery({ queryKey: polarKeys.state, queryFn: getPolarState, retry: shouldRetry, networkMode: 'always' });
}

export type PolarSync = { phase: 'idle' | 'syncing' | 'done' | 'failed'; newCount: number };
/** Connecting and disconnecting, and why the last attempt did not work. */
export type PolarLink =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'canceled'
  | 'consent'
  | 'failed'
  | 'unconfirmed'
  /** Connected, but the Garmin could not be disconnected (WATCH-09). */
  | 'otherStays'
  | 'disconnecting'
  | 'disconnectFailed';
type Status = PolarSync & { link: PolarLink };
const IDLE: Status = { phase: 'idle', newCount: 0, link: 'idle' };

/**
 * Outside the card: opening a form unmounts it and must neither lose the progress nor allow a second call.
 * Kept per session, so a call that outlives a sign-out can neither block nor show in the next one.
 */
const store = createStore<Status & { generation: number | null }>(() => ({ ...IDLE, generation: null }));
const syncing = new Set<number>();
const linking = new Set<number>();

/** Plain read of the sync of the signed-in student, for tests and non-React code. */
export function polarSyncStatus(): PolarSync['phase'] {
  const { generation, phase } = store.getState();
  return generation !== null && isCurrent(generation) ? phase : 'idle';
}

export function resetPolarSync(): void {
  store.setState({ ...IDLE, generation: null });
}

/** The session of `userId`, when that student is the one signed in. */
function sessionOf(userId: string): number | null {
  const current = sessionManager.getCurrent();
  return current && String(current.session.user.id) === userId ? current.generation : null;
}

/** Connection messages belong to the visit: leaving the screen forgets them, as the Garmin one does. */
export function clearPolarNotice(): void {
  const { link } = store.getState();
  if (link !== 'connecting' && link !== 'disconnecting') store.setState({ link: 'idle' });
}

const isCurrent = (generation: number) => sessionManager.getCurrent()?.generation === generation;

/** A result that arrives after the session changed is dropped. */
function write(generation: number, patch: Partial<Status>): void {
  if (!isCurrent(generation)) return;
  const previous = store.getState();
  store.setState({ ...(previous.generation === generation ? previous : IDLE), ...patch, generation });
}

const reload = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: polarKeys.state }).catch(() => undefined);

/** One call at a time (PROF-16), and none while the connection is changing. */
export async function syncPolar(userId: string, client: QueryClient): Promise<void> {
  const generation = sessionOf(userId);
  if (generation === null || syncing.has(generation) || linking.has(generation)) return;
  syncing.add(generation);
  // An older connect or disconnect message gives way to the progress of this sync.
  write(generation, { phase: 'syncing', newCount: 0, link: 'idle' });
  try {
    await putResponse(getLocalDb(), userId, POLAR_ATTEMPT_KEY, null, Date.now()).catch(() => undefined);
    if (!isCurrent(generation)) return;
    const result = await syncPolarActivities();
    if (!isCurrent(generation)) return;
    if (!result.success) throw new Error('refused');
    if (result.saved + result.updated > 0) await refreshCharts(userId);
    write(generation, { phase: 'done', newCount: result.saved });
    // The screen shows when the last sync was.
    void reload(client);
  } catch {
    write(generation, { phase: 'failed' });
    // The server may know the watch is no longer connected.
    void reload(client);
  } finally {
    syncing.delete(generation);
  }
}

/**
 * Where the Polar login returns to (POL-13). Expo Go can only open its own `exp://` address, and on the
 * device it calls itself a bare app, so `createURL` answers `evofit://` there.
 */
function returnAddress(): string {
  const origin = isRunningInExpoGo() ? getBundleOrigin() : null;
  return origin ? `exp://${new URL(origin).host}/--/polar` : Linking.createURL('polar');
}

/**
 * The Polar login opens in the authentication window of the system, so the app never sees the password
 * (POL-02). The code that comes back stays in this function and goes once to the server (POL-08).
 */
async function authorize(generation: number): Promise<PolarLink> {
  const returnUrl = returnAddress();
  const authorizationUrl = await startPolarConnection(returnUrl);
  const asked = new URL(authorizationUrl).searchParams.get('state');
  const result = await WebBrowser.openAuthSessionAsync(authorizationUrl, returnUrl, { preferEphemeralSession: true });
  if (result.type !== 'success') return 'canceled';

  const answer = new URL(result.url).searchParams;
  // An answer to some other request is not completed.
  if (asked === null || answer.get('state') !== asked) return 'failed';
  if (answer.get('error') === 'access_denied') return 'canceled';
  const code = answer.get('code');
  if (!code || !isCurrent(generation)) return 'failed';
  await completePolarConnection(code, asked);
  return 'connected';
}

/** Connect or disconnect, one at a time. The screen then shows what the server says (POL-03, POL-15). */
async function changeLink(
  userId: string,
  client: QueryClient,
  during: PolarLink,
  action: (generation: number) => Promise<PolarLink>,
  failure: (error: unknown) => PolarLink,
  /** Runs once the server confirmed the connection: the answer is the link to show. */
  afterConnected?: () => Promise<PolarLink>,
): Promise<void> {
  const generation = sessionOf(userId);
  if (generation === null || linking.has(generation)) return;
  linking.add(generation);
  write(generation, { link: during, phase: 'idle', newCount: 0 });
  try {
    const outcome = await action(generation).catch(failure);
    if (!isCurrent(generation)) return;
    // A request that timed out may still have worked: the server decides. Read even with the card closed.
    await client.invalidateQueries({ queryKey: polarKeys.state, refetchType: 'all' }).catch(() => undefined);
    if (outcome !== 'connected') return write(generation, { link: outcome });
    const confirmed = client.getQueryData<PolarState>(polarKeys.state)?.is_authorized;
    write(generation, { link: confirmed ? ((await afterConnected?.()) ?? 'connected') : 'unconfirmed' });
  } finally {
    linking.delete(generation);
  }
}

export function connectPolar(userId: string, client: QueryClient): Promise<void> {
  return changeLink(
    userId,
    client,
    'connecting',
    authorize,
    (error) => (error instanceof AppApiError && error.status === 403 ? 'consent' : 'failed'),
    // Only one watch stays connected: the Garmin goes after the Polar was confirmed, never before (WATCH-08, 10).
    async () => ((await dropGarmin()) === 'failed' ? 'otherStays' : 'connected'),
  );
}

/**
 * Disconnects the Polar when another watch was just connected (WATCH-08). Reads the server first, then removes and
 * reads again: `dropped` only when the server says it is gone.
 */
export async function dropPolar(userId: string, client: QueryClient): Promise<DropResult> {
  const state = await client
    .fetchQuery({ queryKey: polarKeys.state, queryFn: getPolarState, staleTime: 0 })
    .catch(() => null);
  if (state === null) return 'failed';
  if (!state.is_authorized) return 'none';
  await removePolar(userId, client);
  return client.getQueryData<PolarState>(polarKeys.state)?.is_authorized === false ? 'dropped' : 'failed';
}

export function removePolar(userId: string, client: QueryClient): Promise<void> {
  return changeLink(
    userId,
    client,
    'disconnecting',
    async (generation) => {
      await disconnectPolar();
      // The server confirmed: show it even if reading the state again fails (POL-15).
      if (isCurrent(generation)) {
        client.setQueryData<PolarState>(polarKeys.state, (old) => old && { ...old, is_authorized: false });
      }
      return 'idle';
    },
    () => 'disconnectFailed',
  );
}

/** Reads the connection and syncs when due (POL-16). Without internet or a readable state it does nothing. */
export async function autoSyncPolar(userId: string, asked = false): Promise<void> {
  if (!isOnline()) return;
  const state = await queryClient
    .fetchQuery({ queryKey: polarKeys.state, queryFn: getPolarState, staleTime: 0 })
    .catch(() => null);
  if (!state?.is_authorized) return;
  // A pull to refresh is a request: no one hour wait (HOME-21).
  if (asked) return syncPolar(userId, queryClient);
  const row = await getResponse(getLocalDb(), userId, POLAR_ATTEMPT_KEY).catch(() => null);
  if (syncIsDue(state.last_successful_sync, row?.fetchedAt ?? null, Date.now())) await syncPolar(userId, queryClient);
}

export function usePolar() {
  const client = useQueryClient();
  const userId = useSession((state) => (state.session ? String(state.session.user.id) : null));
  const generation = useSession((state) => state.generation);
  const status = useStore(store);
  const { phase, newCount, link } = status.generation === generation ? status : IDLE;
  const run = (action: (id: string, client: QueryClient) => Promise<void>) => () =>
    userId === null ? Promise.resolve() : action(userId, client);

  return { phase, newCount, link, sync: run(syncPolar), connect: run(connectPolar), disconnect: run(removePolar) };
}
