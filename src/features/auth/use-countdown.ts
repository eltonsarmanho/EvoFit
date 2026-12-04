import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

const TICK_MS = 1000;

/**
 * Seconds left until `endsAt` (epoch ms), always derived from the clock, never from counting ticks
 * (AUTH-08, AUTH-62). The clock is an external source: it is re-read on every tick and when the app
 * returns to the foreground. `null` means no countdown and returns 0 without any timer.
 */
export function useCountdown(endsAt: number | null): number {
  const subscribe = useCallback(
    (notify: () => void) => {
      if (endsAt === null) return () => undefined;
      const interval = setInterval(() => {
        notify();
        if (Date.now() >= endsAt) clearInterval(interval);
      }, TICK_MS);
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') notify();
      });
      return () => {
        clearInterval(interval);
        subscription.remove();
      };
    },
    [endsAt],
  );

  const getSnapshot = useCallback(
    () => (endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))),
    [endsAt],
  );

  return useSyncExternalStore(subscribe, getSnapshot);
}
