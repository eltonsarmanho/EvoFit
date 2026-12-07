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

/** Outside the card: opening a form unmounts it and must neither lose the progress nor allow a second call. */
const store = createStore<PolarSync & { userId: string | null }>(() => ({ ...IDLE, userId: null }));
const running = new Set<string>();

export function resetPolarSync(): void {
  store.setState({ ...IDLE, userId: null });
}

function currentUserId(): string | null {
  const current = sessionManager.getCurrent();
  return current ? String(current.session.user.id) : null;
}

/** One call at a time per student (PROF-16); a result that arrives after another one signed in is dropped. */
async function syncPolar(userId: string, client: QueryClient): Promise<void> {
  if (running.has(userId) || currentUserId() !== userId) return;
  running.add(userId);
  const write = (phase: PolarSync['phase'], newCount = 0) => {
    if (currentUserId() === userId) store.setState({ phase, newCount, userId });
  };
  write('syncing');
  try {
    const result = await syncPolarActivities();
    if (currentUserId() !== userId) return;
    if (!result.success) throw new Error('refused');
    if (result.saved + result.updated > 0) await refreshCharts(userId);
    write('done', result.saved);
  } catch {
    write('failed');
    // The server may know the watch is no longer connected.
    void client.invalidateQueries({ queryKey: polarKeys.state }).catch(() => undefined);
  } finally {
    running.delete(userId);
  }
}

export function usePolarSync() {
  const client = useQueryClient();
  const userId = useSession((state) => (state.session ? String(state.session.user.id) : null));
  const status = useStore(store);
  const { phase, newCount } = status.userId === userId ? status : IDLE;

  return { phase, newCount, sync: () => (userId === null ? Promise.resolve() : syncPolar(userId, client)) };
}
