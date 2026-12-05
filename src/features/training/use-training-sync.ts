import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session';
import { isOnline } from '@/features/training/connectivity';
import { startOutboxSession } from '@/features/training/outbox';
import { prefetchToday } from '@/features/training/queries';

/**
 * Keeps the training data moving while an authenticated user is in the app (TRAIN-20, TRAIN-34,
 * TRAIN-35): takes a (reference-counted) outbox session, which resumes the pending items and follows
 * the connection, and warms today's workout on mount and on each return to the foreground. A failed
 * prefetch is silent. Binding the outbox to the session stays in `startOutboxSession`.
 */
export function useTrainingSync(): void {
  const userId = useSession((state) => (state.status === 'authenticated' ? String(state.session.user.id) : null));

  useEffect(() => {
    if (userId === null) return;
    const release = startOutboxSession();
    const warm = () => {
      if (isOnline()) void prefetchToday(userId).catch(() => undefined);
    };
    warm();

    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      const returned = next === 'active' && previous !== 'active';
      previous = next;
      if (returned) warm();
    });
    return () => {
      subscription.remove();
      release();
    };
  }, [userId]);
}
