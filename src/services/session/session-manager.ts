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

export function createSessionManager({ storage }: { storage: SessionStorage; effects: SessionEffects }) {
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

  return { store, restore, signIn, getCurrent };
}

export type SessionManager = ReturnType<typeof createSessionManager>;
