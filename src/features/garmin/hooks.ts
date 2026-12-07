import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Platform } from 'react-native';

/** Time to measure ages from: renewed each time the app returns to the foreground. */
export function useForegroundTime(): number {
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setTime(Date.now());
    });
    return () => subscription.remove();
  }, []);
  return time;
}

/** Speaks a new message on iOS, which has no live regions (WCAG 4.1.3); Android uses `accessibilityLiveRegion`. */
export function useAnnounce(message: string | null): void {
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
