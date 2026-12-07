import { useOnAppOpen } from '@/features/garmin/use-on-app-open';
import { autoSyncPolar } from '@/features/profile/polar';

/** Runs the automatic Polar sync when the app opens and each time it returns to the foreground (POL-16). */
export function usePolarAutoSync(): void {
  useOnAppOpen(autoSyncPolar);
}
