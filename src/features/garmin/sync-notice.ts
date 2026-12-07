import { GARMIN_COPY, newActivitiesText } from '@/features/garmin/domain';
import type { SyncPhase } from '@/features/garmin/sync';

/** What to tell about the sync; a failure is not mentioned while offline (GARM-12, 14, 17). */
export function syncNotice(phase: SyncPhase, newCount: number, online: boolean): string | null {
  if (phase === 'syncing') return GARMIN_COPY.syncing;
  if (phase === 'done') return newActivitiesText(newCount);
  if (phase === 'no_profile') return GARMIN_COPY.noProfile;
  return phase === 'failed' && online ? GARMIN_COPY.syncFailed : null;
}
