import { revokeRefreshToken, sessionManager } from '@/features/auth/session';
import type { LoginFailureReason } from '@/features/auth/messages';
import { AppApiError } from '@/services/api/errors';
import { login } from '@/services/endpoints/auth';
import type { SessionManager } from '@/services/session/session-manager';

export type LoginOutcome = { ok: true } | { ok: false; reason: LoginFailureReason; retryAfter?: number };

/** Collaborators, replaceable in tests. */
export type LoginDeps = {
  login: typeof login;
  sessionManager: Pick<SessionManager, 'signIn'>;
  revoke: (refreshToken: string) => void | Promise<void>;
};

const defaultDeps: LoginDeps = { login, sessionManager, revoke: revokeRefreshToken };

/** Only codes: the server `detail` and exception messages never leave this function (AUTH-12). */
function failureFor(error: unknown): LoginOutcome {
  if (error instanceof AppApiError) {
    if (error.kind === 'network') return { ok: false, reason: 'network' };
    if (error.kind === 'http') {
      switch (error.status) {
        case 401:
          return { ok: false, reason: 'invalid_credentials' };
        case 422:
          return { ok: false, reason: 'invalid_email' };
        case 429:
          return { ok: false, reason: 'rate_limited', retryAfter: error.retryAfter ?? 60 };
        case 503:
          return { ok: false, reason: 'unavailable' };
      }
    }
  }
  return { ok: false, reason: 'generic' };
}

/**
 * Logs a student in (AUTH-02, 06, 07, 09..11, 13, 14, 48, 49). Never rejects. A trainer account, or a
 * session that could not be established, discards the received tokens and revokes the refresh token
 * without waiting. The password is only a parameter here: it is never stored anywhere.
 */
export async function performLogin(email: string, password: string, overrides: Partial<LoginDeps> = {}): Promise<LoginOutcome> {
  const deps = { ...defaultDeps, ...overrides };
  const revokeQuietly = (refreshToken: string) => {
    try {
      void Promise.resolve(deps.revoke(refreshToken)).catch(() => undefined);
    } catch {
      // revoking is best effort (AUTH-14, AUTH-49)
    }
  };

  let received: string | undefined;
  try {
    const response = await deps.login(email.trim(), password);
    received = response.refresh_token;
    if (response.user.admin || response.user.super_admin) {
      revokeQuietly(received);
      return { ok: false, reason: 'trainer' };
    }
    await deps.sessionManager.signIn(response.user, {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
    });
    return { ok: true };
  } catch (error) {
    if (received !== undefined) revokeQuietly(received); // the 200 arrived but no session was established
    return failureFor(error); // a SessionStorageError or anything unexpected lands in `generic`
  }
}
