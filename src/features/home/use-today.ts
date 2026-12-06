import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { localIsoDate } from '@/features/training/domain/dates';

/**
 * The local day `YYYY-MM-DD`, read again when the app returns to the foreground and when the screen gains
 * focus, so an app left open overnight shows the new day (HOME-16). No timer: nothing runs while it is idle,
 * and an unchanged day sets the same string, which renders nothing.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => localIsoDate(new Date()));

  useFocusEffect(useCallback(() => setToday(localIsoDate(new Date())), []));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(localIsoDate(new Date()));
    });
    return () => subscription.remove();
  }, []);

  return today;
}
