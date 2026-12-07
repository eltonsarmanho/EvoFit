import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session';
import { shouldAutoSync } from '@/features/garmin/domain';
import { garminKeys, readLastAttempt, syncGarmin } from '@/features/garmin/sync';
import { isOnline } from '@/features/training/connectivity';
import { getGarminState } from '@/services/endpoints/garmin';
import { queryClient } from '@/services/query/query-client';

/** Reads the connection and syncs when due (GARM-11); without internet or a readable state it does nothing. */
export async function autoSyncGarmin(userId: string): Promise<void> {
  if (!isOnline()) return;
  const state = await queryClient
    .fetchQuery({ queryKey: garminKeys.state, queryFn: getGarminState, staleTime: 0 })
    .catch(() => null);
  if (state === null) return;
  const lastAttempt = await readLastAttempt(userId);
  if (shouldAutoSync(state, lastAttempt, Date.now())) await syncGarmin(userId);
}

/** Runs the automatic sync when the app opens and each time it returns to the foreground (GARM-11). */
export function useGarminAutoSync(): void {
  const userId = useSession((state) => (state.status === 'authenticated' ? String(state.session.user.id) : null));

  useEffect(() => {
    if (userId === null) return;
    void autoSyncGarmin(userId);

    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      const returned = next === 'active' && previous !== 'active';
      previous = next;
      if (returned) void autoSyncGarmin(userId);
    });
    return () => subscription.remove();
  }, [userId]);
}
