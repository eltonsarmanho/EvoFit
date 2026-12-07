import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session';

/** Runs for the signed-in student when the app opens and each time it returns to the foreground. */
export function useOnAppOpen(run: (userId: string) => Promise<void>): void {
  const userId = useSession((state) => (state.status === 'authenticated' ? String(state.session.user.id) : null));

  useEffect(() => {
    if (userId === null) return;
    void run(userId);

    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      const returned = next === 'active' && previous !== 'active';
      previous = next;
      if (returned) void run(userId);
    });
    return () => subscription.remove();
  }, [userId, run]);
}
