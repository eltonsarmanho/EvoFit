import { resetStartSessionForTest } from '@/features/auth/bootstrap';
import { sessionManager } from '@/features/auth/session';
import { resetQueryCache } from '@/services/query/query-client';

/**
 * Puts the app singletons back to a fresh launch, in ONE module registry (never use
 * `jest.isolateModules` to restart a UI app: it creates a second copy of React):
 * - the session manager goes back to `restoring`, generation 0, no session, no end reason (this is
 *   the zustand store of `useSession`, so mounted hooks follow);
 * - the memoization of `startSession` is dropped, so the next call runs the bootstrap again;
 * - the query and mutation caches are emptied.
 * The fake SecureStore and the AsyncStorage mock keep their data (like a device between launches).
 * Operations the manager queued earlier see a state they no longer match and do nothing.
 */
export async function resetAppForTest(): Promise<void> {
  sessionManager.store.setState({ status: 'restoring', generation: 0, session: null, endReason: null }, true);
  resetStartSessionForTest();
  resetQueryCache();
  // let already-running storage operations (microtasks only) settle
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
}
