import { QueryClient } from '@tanstack/react-query';

/** The single QueryClient of the app; the session manager clears it when a session ends (AUTH-36). */
export const queryClient = new QueryClient();

/**
 * Cancels in-flight queries, then empties the query and mutation caches. Synchronous in effect,
 * so it can run inside `end()` before any asynchronous step (AUTH-61).
 */
export function resetQueryCache(): void {
  void queryClient.cancelQueries().catch(() => undefined);
  queryClient.clear();
}
