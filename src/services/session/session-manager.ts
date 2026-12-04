import { createStore, type StoreApi } from 'zustand/vanilla';

import {
  storedSessionSchema,
  type SessionUser,
} from '@/services/session/schemas';
import type { Session, SessionStorage } from '@/services/session/secure-session-store';

export type { Session, SessionStorage, SessionUser };

export type EndReason = 'user' | 'expired' | 'trainer';

export type SessionState =
  | { status: 'restoring'; generation: number; session: null; endReason: null }
  | { status: 'anonymous'; generation: number; session: null; endReason: EndReason | null }
  | { status: 'authenticated'; generation: number; session: Session; endReason: null };

export type SessionTokens = { accessToken: string; refreshToken: string };

/** Side effects injected by the composition root, so `services/session` never imports `services/api`. */
export type SessionEffects = {
  /** Revokes a refresh token on the server (fire and forget). */
  revoke(refreshToken: string): void | Promise<void>;
  /** Cancels in-flight queries and empties the query and mutation caches. */
  resetCache(): void;
};

/** The session could not be written to the secure storage (AUTH-49). Carries no cause. */
export class SessionStorageError extends Error {
  constructor() {
    super('Session storage failed');
  }
}
SessionStorageError.prototype.name = 'SessionStorageError';

export function createSessionManager({ storage, effects }: { storage: SessionStorage; effects: SessionEffects }) {
  const store: StoreApi<SessionState> = createStore<SessionState>(() => ({
    status: 'restoring',
    session: null,
    generation: 0,
    endReason: null,
  }));
  const set = (state: SessionState) => store.setState(state, true);

  // One promise chain for every storage operation (AUTH-23). Each queued task re-reads the state
  // when it runs and decides by itself whether it still applies.
  let tail: Promise<unknown> = Promise.resolve();
  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = tail.then(task, task);
    tail = run.catch(() => undefined);
    return run;
  }

  function restore(): Promise<void> {
    return enqueue(async () => {
      if (store.getState().status !== 'restoring') return;
      let restored: Session | null = null;
      try {
        const parsed = storedSessionSchema.safeParse(await storage.load());
        restored = parsed.success ? parsed.data : null;
      } catch {
        restored = null;
      }
      const { generation } = store.getState();
      if (restored) {
        set({ status: 'authenticated', generation, session: restored, endReason: null });
        return;
      }
      set({ status: 'anonymous', generation, session: null, endReason: null });
      try {
        await storage.erase();
      } catch {
        // an item that cannot be removed is ignored (AUTH-17)
      }
    });
  }

  /**
   * Ends the live session (AUTH-36, AUTH-60, AUTH-61). The state switch and the cache reset happen
   * synchronously; erasing the item and revoking on the server follow without being awaited.
   * With `generation`, it only ends the session born in that generation (AUTH-50).
   */
  function end(reason: EndReason, generation?: number): void {
    const state = store.getState();
    if (state.status !== 'authenticated') return;
    if (generation !== undefined && generation !== state.generation) return;

    const { refreshToken } = state.session;
    const nextGeneration = state.generation + 1;
    set({ status: 'anonymous', generation: nextGeneration, session: null, endReason: reason });
    try {
      effects.resetCache();
    } catch {
      // a failing cache reset must not keep the session alive
    }

    void enqueue(async () => {
      const current = store.getState();
      if (current.status !== 'anonymous' || current.generation !== nextGeneration) return;
      try {
        await storage.erase();
      } catch {
        // retry and the empty overwrite belong to the storage (AUTH-54)
      }
    });

    if (reason !== 'expired') {
      try {
        void Promise.resolve(effects.revoke(refreshToken)).catch(() => undefined);
      } catch {
        // revoking is best effort (AUTH-37)
      }
    }
  }

  /** Persists whatever session is live when the task runs; `onFailure` handles a failed write. */
  function persistLive(generation: number, onFailure: () => Promise<void>): void {
    void enqueue(async () => {
      const current = store.getState();
      if (current.status !== 'authenticated' || current.generation !== generation) return;
      try {
        await storage.save(current.session);
      } catch {
        await onFailure();
      }
    });
  }

  /**
   * Applies a renewed token pair to the live session (AUTH-26, AUTH-31, AUTH-50, AUTH-63).
   * `'stale'`: the session it belongs to is gone. `'trainer'`: the refreshed user is a trainer,
   * so the session was ended and the NEW refresh token revoked.
   */
  function applyRefreshed(
    generation: number,
    tokens: SessionTokens,
    user?: SessionUser,
  ): 'applied' | 'stale' | 'trainer' {
    const state = store.getState();
    if (state.status !== 'authenticated' || state.generation !== generation) return 'stale';

    if (user && (user.admin || user.super_admin)) {
      // The new pair lives in memory only, so `end` revokes the new refresh token; nothing is written.
      set({ ...state, session: { ...state.session, ...tokens } });
      end('trainer', generation);
      return 'trainer';
    }

    set({ ...state, session: { ...tokens, user: user ?? state.session.user } });
    persistLive(generation, async () => {
      try {
        await storage.erase(); // the stored refresh token was rotated away: next launch shows the login
      } catch {
        // best effort (AUTH-31)
      }
    });
    return 'applied';
  }

  /** Applies the name and e-mail from `/me` to the live session (AUTH-20); a stale generation is ignored. */
  function updateUser(generation: number, user: SessionUser): void {
    const state = store.getState();
    if (state.status !== 'authenticated' || state.generation !== generation) return;
    set({ ...state, session: { ...state.session, user: { ...state.session.user, name: user.name, email: user.email } } });
    persistLive(generation, async () => undefined);
  }

  function clearEndReason(): void {
    const state = store.getState();
    if (state.status === 'anonymous' && state.endReason !== null) set({ ...state, endReason: null });
  }

  async function signIn(user: SessionUser, tokens: SessionTokens): Promise<void> {
    const expected = store.getState();
    if (expected.status !== 'anonymous') throw new Error('signIn requires an anonymous session');
    const session: Session = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, user };
    await enqueue(async () => {
      const current = store.getState();
      if (current.status !== 'anonymous' || current.generation !== expected.generation) {
        throw new Error('signIn requires an anonymous session');
      }
      try {
        await storage.save(session);
      } catch {
        try {
          await storage.erase();
        } catch {
          // best effort (AUTH-49)
        }
        throw new SessionStorageError();
      }
      set({ status: 'authenticated', generation: current.generation + 1, session, endReason: null });
    });
  }

  function getCurrent(): { generation: number; session: Session } | null {
    const state = store.getState();
    return state.status === 'authenticated' ? { generation: state.generation, session: state.session } : null;
  }

  return { store, restore, signIn, end, clearEndReason, applyRefreshed, updateUser, getCurrent };
}

export type SessionManager = ReturnType<typeof createSessionManager>;
