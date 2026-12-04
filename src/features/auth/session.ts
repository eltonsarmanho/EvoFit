import { useStore } from 'zustand';

import { apiClient } from '@/services/api/client';
import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { env } from '@/config/env';
import { logout, refreshTokens } from '@/services/endpoints/auth';
import { resetQueryCache } from '@/services/query/query-client';
import { secureSessionStorage } from '@/services/session/secure-session-store';
import { createSessionManager, type SessionState } from '@/services/session/session-manager';

/** Revokes a refresh token on the server without waiting and ignoring any failure (AUTH-14, AUTH-37, AUTH-58). */
export function revokeRefreshToken(refreshToken: string): void {
  void logout(refreshToken).catch(() => undefined);
}

/** The app's one session manager: real SecureStore storage, real side effects. */
export const sessionManager = createSessionManager({
  storage: secureSessionStorage,
  effects: { revoke: revokeRefreshToken, resetCache: resetQueryCache },
});

installAuthInterceptors(apiClient, {
  session: sessionManager,
  baseUrl: env.apiUrl,
  refresh: refreshTokens,
  revoke: revokeRefreshToken,
});

/** Reactive read of the session state (e.g. `useSession((s) => s.status)`). */
export function useSession<T>(selector: (state: SessionState) => T): T {
  return useStore(sessionManager.store, selector);
}
