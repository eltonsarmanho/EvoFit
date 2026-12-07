import { shouldAutoSync } from '@/features/garmin/domain';
import { garminKeys, readLastAttempt, syncGarmin } from '@/features/garmin/sync';
import { useOnAppOpen } from '@/features/garmin/use-on-app-open';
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
  useOnAppOpen(autoSyncGarmin);
}
