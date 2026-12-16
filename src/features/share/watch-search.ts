import { connectionOf } from '@/features/garmin/domain';
import { garminKeys, garminSyncStatus } from '@/features/garmin/sync';
import { autoSyncGarmin } from '@/features/garmin/use-garmin-auto-sync';
import { autoSyncPolar, polarKeys, polarSyncStatus } from '@/features/profile/polar';
import { isOnline } from '@/features/training/connectivity';
import type { GarminState } from '@/services/endpoints/garmin';
import type { PolarState } from '@/services/endpoints/polar';
import { queryClient } from '@/services/query/query-client';

/** Why "Buscar dados do relógio" brought nothing. `none` only when the watches were really asked. */
export type WatchNotice = 'none' | 'offline' | 'failed' | 'expired' | 'syncing';

export const WATCH_NOTICE: Record<WatchNotice, string> = {
  none: 'Nenhum treino de musculação do relógio nesta data.',
  offline: 'Sem conexão. Tente de novo quando houver internet.',
  failed: 'Não foi possível buscar os dados do relógio. Tente de novo.',
  expired: 'A conexão do relógio expirou. Entre de novo pelo Início.',
  syncing: 'O relógio ainda está sincronizando. Tente de novo em instantes.',
};

/**
 * Syncs the connected watches, skipping the one hour wait, then reads again with `reread`, which answers false
 * when the read did not come from the server (SHARE-26).
 */
export async function searchWatch(userId: string, reread: () => Promise<boolean>): Promise<WatchNotice> {
  if (!isOnline()) return 'offline';
  await Promise.allSettled([autoSyncGarmin(userId, true), autoSyncPolar(userId, true)]);
  const fresh = await reread().catch(() => false);

  const garmin = queryClient.getQueryData<GarminState>(garminKeys.state);
  const polar = queryClient.getQueryData<PolarState>(polarKeys.state);
  const connection = garmin ? connectionOf(garmin) : 'disconnected';
  if (connection === 'expired') return 'expired';

  // A state that could not be read means its watch was not asked.
  const unread = [garminKeys.state, polarKeys.state].some((key) => queryClient.getQueryState(key)?.status === 'error');
  const phases = [
    connection === 'connected' ? garminSyncStatus().phase : 'idle',
    polar?.is_authorized ? polarSyncStatus() : 'idle',
  ];
  if (phases.includes('syncing')) return 'syncing';
  if (unread || !fresh || phases.some((phase) => phase === 'failed' || phase === 'no_profile')) return 'failed';
  return 'none';
}
