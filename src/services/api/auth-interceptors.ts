import { isAxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

import { AppApiError, isTokenInvalid401, toAppApiError } from '@/services/api/errors';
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

  // Single flight (AUTH-27): one refresh per session generation; a different generation never joins it.
  let inflight: { generation: number; promise: Promise<void> } | null = null;

  /** Best effort: a refresh token that was issued but will not be used is revoked (AUTH-58). */
  function discard(refreshToken: string): void {
    try {
      void Promise.resolve(options.revoke(refreshToken)).catch(() => undefined);
    } catch {
      // revoking is best effort
    }
  }

  /**
   * Resolves when the new pair was applied; otherwise rejects with what every waiter must see:
   * `session_expired` (definitive 401, trainer, or the session is gone) or `network` (AUTH-29..32, AUTH-63).
   */
  function refreshOnce(generation: number, refreshToken: string): Promise<void> {
    if (inflight?.generation === generation) return inflight.promise;
    const promise = (async () => {
      let result: RefreshTokens;
      try {
        result = await options.refresh(refreshToken);
      } catch (failure) {
        const error = toAppApiError(failure);
        if (error.kind === 'http' && error.status === 401) {
          session.end('expired', generation); // ignored when the generation is no longer the live one
          throw new AppApiError('session_expired');
        }
        // Anything else keeps the session (AUTH-30), unless it is already gone (AUTH-32).
        throw new AppApiError(session.getCurrent()?.generation === generation ? 'network' : 'session_expired');
      }
      const tokens = { accessToken: result.access_token, refreshToken: result.refresh_token };
      const applied = session.applyRefreshed(generation, tokens, result.user);
      if (applied === 'stale') discard(result.refresh_token);
      if (applied !== 'applied') throw new AppApiError('session_expired'); // stale (AUTH-32) or trainer (AUTH-63)
    })();
    const flight = { generation, promise };
    inflight = flight;
    const clear = () => {
      if (inflight === flight) inflight = null;
    };
    promise.then(clear, clear);
    return promise;
  }

  /** A 401 "Token inválido ou expirado" on a Bearer request (AUTH-26..28, AUTH-50). */
  async function handleTokenInvalid(config: InternalAxiosRequestConfig, generation: number): Promise<unknown> {
    const current = session.getCurrent();
    if (!current || current.generation !== generation) throw new AppApiError('session_expired');
    if (config.retried || !current.session.refreshToken) {
      session.end('expired', generation);
      throw new AppApiError('session_expired');
    }
    await refreshOnce(generation, current.session.refreshToken);
    return client.request({ ...config, retried: true });
  }

  const request = client.interceptors.request.use((config) => {
    const url = client.getUri(config);
    const current = isApiUrl(url, baseUrl) && !isAuthRoute(url, baseUrl) ? session.getCurrent() : null;
    // A repeated request belongs to the session that sent it: never send it with another account's token (AUTH-50).
    if (config.retried && config.sessionGeneration !== undefined && current?.generation !== config.sessionGeneration) {
      throw new AppApiError('session_expired');
    }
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
  const response = client.interceptors.response.use(undefined, async (error: unknown) => {
    if (isTokenInvalid401(error) && isAxiosError(error) && error.config?.sessionGeneration !== undefined) {
      try {
        return await handleTokenInvalid(error.config, error.config.sessionGeneration);
      } catch (failure) {
        throw toAppApiError(failure);
      }
    }
    throw toAppApiError(error);
  });

  installed.set(client, { request, response });
}
