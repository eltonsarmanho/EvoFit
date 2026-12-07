import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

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
