import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { sessionManager, useSession } from '@/features/auth/session';
import { refreshCharts } from '@/features/garmin/sync';
import { shouldRetry } from '@/features/training/queries';
import { getPolarState, syncPolarActivities } from '@/services/endpoints/polar';

export const polarKeys = { state: ['polar', 'state'] as const };

export function usePolarState() {
  return useQuery({ queryKey: polarKeys.state, queryFn: getPolarState, retry: shouldRetry, networkMode: 'always' });
}

export type PolarSync = { phase: 'idle' | 'syncing' | 'done' | 'failed'; newCount: number };
const IDLE: PolarSync = { phase: 'idle', newCount: 0 };

/**
 * Outside the card: opening a form unmounts it and must neither lose the progress nor allow a second call.
 * Kept per session, so a call that outlives a sign-out can neither block nor show in the next one.
 */
const store = createStore<PolarSync & { generation: number | null }>(() => ({ ...IDLE, generation: null }));
const running = new Set<number>();

export function resetPolarSync(): void {
  store.setState({ ...IDLE, generation: null });
}

const isCurrent = (generation: number) => sessionManager.getCurrent()?.generation === generation;

/** One call at a time (PROF-16); a result that arrives after the session changed is dropped. */
async function syncPolar(userId: string, client: QueryClient): Promise<void> {
  const current = sessionManager.getCurrent();
  if (!current || String(current.session.user.id) !== userId || running.has(current.generation)) return;
  const { generation } = current;
  running.add(generation);
  const write = (phase: PolarSync['phase'], newCount = 0) => {
    if (isCurrent(generation)) store.setState({ phase, newCount, generation });
  };
  write('syncing');
  try {
    const result = await syncPolarActivities();
    if (!isCurrent(generation)) return;
    if (!result.success) throw new Error('refused');
    if (result.saved + result.updated > 0) await refreshCharts(userId);
    write('done', result.saved);
  } catch {
    write('failed');
    // The server may know the watch is no longer connected.
    void client.invalidateQueries({ queryKey: polarKeys.state }).catch(() => undefined);
  } finally {
    running.delete(generation);
  }
}

export function usePolarSync() {
  const client = useQueryClient();
  const userId = useSession((state) => (state.session ? String(state.session.user.id) : null));
  const generation = useSession((state) => state.generation);
  const status = useStore(store);
  const { phase, newCount } = status.generation === generation ? status : IDLE;

  return { phase, newCount, sync: () => (userId === null ? Promise.resolve() : syncPolar(userId, client)) };
}
