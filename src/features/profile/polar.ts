import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { sessionManager } from '@/features/auth/session';
import { refreshCharts } from '@/features/garmin/sync';
import { shouldRetry } from '@/features/training/queries';
import { getPolarState, syncPolarActivities } from '@/services/endpoints/polar';

export const polarKeys = { state: ['polar', 'state'] as const };

export function usePolarState() {
  return useQuery({ queryKey: polarKeys.state, queryFn: getPolarState, retry: shouldRetry, networkMode: 'always' });
}

export type PolarSync = { phase: 'idle' | 'syncing' | 'done' | 'failed'; newCount: number };

/** One call at a time (PROF-16); a result that arrives after the session changed is dropped. */
export function usePolarSync() {
  const client = useQueryClient();
  const inFlight = useRef(false);
  const [status, setStatus] = useState<PolarSync>({ phase: 'idle', newCount: 0 });

  const sync = async () => {
    const current = sessionManager.getCurrent();
    if (inFlight.current || !current) return;
    inFlight.current = true;
    setStatus({ phase: 'syncing', newCount: 0 });
    const same = () => sessionManager.getCurrent()?.generation === current.generation;
    try {
      const result = await syncPolarActivities();
      if (!same()) return;
      if (!result.success) throw new Error('refused');
      if (result.saved + result.updated > 0) await refreshCharts(String(current.session.user.id));
      setStatus({ phase: 'done', newCount: result.saved });
    } catch {
      if (!same()) return;
      setStatus({ phase: 'failed', newCount: 0 });
      // The server may know the watch is no longer connected.
      void client.invalidateQueries({ queryKey: polarKeys.state }).catch(() => undefined);
    } finally {
      inFlight.current = false;
    }
  };

  return { ...status, sync };
}
