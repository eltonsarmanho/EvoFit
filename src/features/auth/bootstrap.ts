import { sessionManager } from '@/features/auth/session';
import { getMe } from '@/services/endpoints/auth';
import { eraseResidualSessionOnFirstRun } from '@/services/session/first-run';

let started: Promise<void> | null = null;

/** Refreshes name and e-mail from `/me` once; every outcome but a student 200 or a trainer 200 is ignored (AUTH-20..22). */
async function refreshProfile(generation: number): Promise<void> {
  try {
    const me = await getMe();
    // The generation captured at start keeps a late answer from touching another account (AUTH-50).
    if (me.admin || me.super_admin) sessionManager.end('trainer', generation);
    else sessionManager.updateUser(generation, me);
  } catch {
    // offline, server error, invalid body or a session that ended: keep the session, show nothing (AUTH-22)
  }
}

/**
 * Starts the session once per launch: first-run cleanup, then restore, then `/me` in the
 * background without waiting for it (AUTH-16, AUTH-20, AUTH-43). Memoized, so React StrictMode
 * or a second caller cannot run it twice. Never rejects.
 */
export function startSession(): Promise<void> {
  started ??= (async () => {
    await eraseResidualSessionOnFirstRun();
    await sessionManager.restore();
    const current = sessionManager.getCurrent();
    if (current) void refreshProfile(current.generation);
  })();
  return started;
}

/** Test-only: forgets the memoization so the next `startSession` bootstraps again (see tests/support/reset-app.ts). */
export function resetStartSessionForTest(): void {
  started = null;
}
