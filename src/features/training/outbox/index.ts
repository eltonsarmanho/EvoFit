import { sessionManager } from '@/features/auth/session';
import { isOnline, startConnectivity } from '@/features/training/connectivity';
import { createOutbox, type Outbox } from '@/features/training/outbox/engine';
import { postExecution } from '@/services/endpoints/diary';
import { openLocalDb } from '@/services/local-store/expo-sqlite-db';
import type { LocalDb } from '@/services/local-store/local-db';
import { purgeOtherUsers } from '@/services/local-store/user-data';
import type { SessionState } from '@/services/session/session-manager';

/** The slice of the session store the binding needs. */
type SessionStore = {
  getState(): SessionState;
  subscribe(listener: () => void): () => void;
};

/**
 * Starts the outbox for whoever is authenticated and stops it when nobody is (TRAIN-18, TRAIN-36,
 * TRAIN-37). A newly authenticated user first erases the data of any other user (TRAIN-36); the end
 * of a session stops the outbox and leaves every row where it is (TRAIN-37). Repeated state changes
 * of the same user (token refresh, profile update) do nothing. Returns the function that unbinds
 * and stops the outbox.
 */
export function bindOutboxToSession(store: SessionStore, outbox: Outbox, db: LocalDb): () => void {
  /** The user the outbox is started (or being started) for; null when stopped. */
  let current: string | null = null;
  /** Invalidates a start that is still waiting for the purge when the session changes meanwhile. */
  let token = 0;

  function apply(): void {
    const state = store.getState();
    if (state.status === 'restoring') return;
    const user = state.status === 'authenticated' ? String(state.session.user.id) : null;
    if (user === current) return;
    current = user;
    token += 1;
    const mine = token;
    outbox.stop(); // nothing of the previous owner is sent from here on
    if (user === null) return;
    void (async () => {
      try {
        await purgeOtherUsers(db, user);
      } catch {
        // The outbox only ever reads this user's rows, so it can start; the next login purges again.
      }
      if (mine !== token) return;
      try {
        await outbox.start(user);
      } catch {
        // the local database is unavailable: nothing can be sent, nothing is lost
      }
    })();
  }

  const unsubscribe = store.subscribe(apply);
  apply();
  return () => {
    unsubscribe();
    token += 1;
    current = null;
    outbox.stop();
  };
}

/** The real database, opened on first use so the outbox can exist before SQLite is ready. */
const lazyDb: LocalDb = {
  run: (sql, params) => openLocalDb().then((db) => db.run(sql, params)),
  all: <T>(sql: string, params?: Parameters<LocalDb['all']>[1]) => openLocalDb().then((db) => db.all<T>(sql, params)),
  first: <T>(sql: string, params?: Parameters<LocalDb['first']>[1]) =>
    openLocalDb().then((db) => db.first<T>(sql, params)),
  transaction: (task) => openLocalDb().then((db) => db.transaction(task)),
};

/** The app's single database handle (lazy), shared by the outbox, drafts and stored responses. */
export function getLocalDb(): LocalDb {
  return lazyDb;
}

let outbox: Outbox | null = null;

/** The app's single outbox: real SQLite, the real endpoint, the device clock and the connectivity state. */
export function getOutbox(): Outbox {
  outbox ??= createOutbox({
    db: lazyDb,
    send: postExecution,
    now: Date.now,
    setTimer: (callback, ms) => setTimeout(callback, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    isOnline,
  });
  return outbox;
}

let subscribers = 0;
let unbind: (() => void) | null = null;

/**
 * Connects the outbox to the session and to the connection state. Calls are counted: the
 * binding exists once however many callers ask (a remounted layout, say), and is undone when
 * the last one lets go. Returns the function that lets go.
 */
export function startOutboxSession(): () => void {
  if (subscribers === 0) {
    const stopOutbox = bindOutboxToSession(sessionManager.store, getOutbox(), lazyDb);
    const stopConnectivity = startConnectivity(getOutbox());
    unbind = () => {
      stopConnectivity();
      stopOutbox();
    };
  }
  subscribers += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    subscribers -= 1;
    if (subscribers === 0) {
      unbind?.();
      unbind = null;
    }
  };
}
