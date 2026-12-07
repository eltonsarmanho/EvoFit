import { router } from 'expo-router';

import { WatchEntry } from '@/components/ui/watch-entry';
import { connectionOf, GARMIN_COPY, lastSyncText } from '@/features/garmin/domain';
import { useForegroundTime } from '@/features/garmin/hooks';
import { useGarminState, useGarminSync } from '@/features/garmin/sync';
import { syncNotice } from '@/features/garmin/sync-notice';
import { useIsOnline } from '@/features/training/connectivity';
import type { GarminState } from '@/services/endpoints/garmin';

function stateLine(state: GarminState, readAt: number): string {
  const connection = connectionOf(state);
  if (connection === 'disconnected') return GARMIN_COPY.invite;
  if (connection === 'expired') return GARMIN_COPY.expired;
  return lastSyncText(state.last_successful_sync, readAt) ?? GARMIN_COPY.connected;
}

/** The Início entry to the watch screen, with the sync progress and failures (GARM-12, GARM-14). */
export function GarminCard() {
  const online = useIsOnline();
  const state = useGarminState();
  const sync = useGarminSync();
  const now = useForegroundTime();
  // A finished sync shows in the "last sync" line, so only progress and problems replace it here.
  const notice = sync.phase === 'done' ? null : syncNotice(sync.phase, sync.newCount, online);
  const line = notice ?? (state.data ? stateLine(state.data, Math.max(now, state.dataUpdatedAt)) : GARMIN_COPY.tapToSee);

  return <WatchEntry title={GARMIN_COPY.title} line={line} onPress={() => router.push('/relogio')} />;
}
