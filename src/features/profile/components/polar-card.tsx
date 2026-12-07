import { router } from 'expo-router';

import { WatchEntry } from '@/components/ui/watch-entry';
import { GARMIN_COPY, lastSyncText } from '@/features/garmin/domain';
import { useForegroundTime } from '@/features/garmin/hooks';
import { usePolar, usePolarState } from '@/features/profile/polar';
import { POLAR_COPY } from '@/features/profile/polar-copy';
import { useIsOnline } from '@/features/training/connectivity';
import type { PolarState } from '@/services/endpoints/polar';

function stateLine(state: PolarState, readAt: number): string {
  if (!state.is_authorized) return GARMIN_COPY.invite;
  return lastSyncText(state.last_successful_sync, readAt) ?? POLAR_COPY.connected;
}

/** The Perfil entry to the Polar screen, with the sync progress and failures (POL-18). */
export function PolarCard() {
  const online = useIsOnline();
  const state = usePolarState();
  const { phase } = usePolar();
  const now = useForegroundTime();
  const line =
    phase === 'syncing'
      ? GARMIN_COPY.syncing
      : phase === 'failed' && online
        ? POLAR_COPY.syncFailed
        : state.data
          ? stateLine(state.data, Math.max(now, state.dataUpdatedAt))
          : GARMIN_COPY.tapToSee;

  return <WatchEntry title={POLAR_COPY.title} line={line} onPress={() => router.push('/relogio-polar')} />;
}
