import type { AxiosInstance } from 'axios';

import { toAppApiError } from '@/services/api/errors';
import type { RefreshTokens } from '@/services/endpoints/auth';
import type { SessionUser } from '@/services/session/schemas';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Generation of the session that sent the request (AUTH-50). Set only on Bearer requests. */
    sessionGeneration?: number;
    /** True once the request was repeated after a refresh (AUTH-26). */
    retried?: boolean;
  }
}

/** What the interceptors need from the session manager; never the concrete store. */
export type SessionAccess = {
  getCurrent(): { generation: number; session: { accessToken: string; refreshToken: string } } | null;
  applyRefreshed(
    generation: number,
    tokens: { accessToken: string; refreshToken: string },
    user?: SessionUser,
  ): 'applied' | 'stale' | 'trainer';
  end(reason: 'user' | 'expired' | 'trainer', generation?: number): void;
};

export type AuthInterceptorOptions = {
  session: SessionAccess;
  /** API base URL without a trailing slash (AUTH-52). */
  baseUrl: string;
  refresh: (refreshToken: string) => Promise<RefreshTokens>;
  revoke: (refreshToken: string) => void | Promise<void>;
};

const NO_BEARER_PATHS = new Set(['/auth/mobile/login', '/auth/mobile/refresh', '/auth/mobile/logout']);

const installed = new WeakMap<AxiosInstance, { request: number; response: number }>();

/** True when the resolved URL belongs to the API (text prefix; `new URL` is only partly supported in React Native). */
function isApiUrl(url: string, baseUrl: string): boolean {
  return url === baseUrl || url.startsWith(`${baseUrl}/`);
}

function isAuthRoute(url: string, baseUrl: string): boolean {
  const path = url.slice(baseUrl.length).split(/[?#]/)[0].replace(/\/+$/, '');
  return NO_BEARER_PATHS.has(path);
}

/**
 * Installs the auth interceptors on `client`, replacing any earlier
 * installation made on the same client (idempotent, safe under Fast Refresh).
 */
export function installAuthInterceptors(client: AxiosInstance, options: AuthInterceptorOptions): void {
  const previous = installed.get(client);
  if (previous) {
    client.interceptors.request.eject(previous.request);
    client.interceptors.response.eject(previous.response);
  }

  const { session, baseUrl } = options;

  const request = client.interceptors.request.use((config) => {
    const url = client.getUri(config);
    const current = isApiUrl(url, baseUrl) && !isAuthRoute(url, baseUrl) ? session.getCurrent() : null;
    if (current) {
      config.headers.set('Authorization', `Bearer ${current.session.accessToken}`);
      config.sessionGeneration = current.generation;
    } else {
      config.headers.delete('Authorization');
      delete config.sessionGeneration;
    }
    return config;
  });

  // Every error leaves `services/api` as an AppApiError (AUTH-51, AD-003). A 401 that is not the
  // token rejection is an ordinary http error: no refresh, no retry, session kept (AUTH-53).
  const response = client.interceptors.response.use(undefined, (error: unknown) => {
    throw toAppApiError(error);
  });

  installed.set(client, { request, response });
}
