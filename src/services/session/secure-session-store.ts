import * as SecureStore from 'expo-secure-store';

import { storedSessionSchema, type StoredSession } from '@/services/session/schemas';

export const SESSION_KEY = 'evofit.session.v1';

/** Applied to every SecureStore call (AUTH-23): never backed up, never moved to another device. */
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export type Session = StoredSession;

/** Injectable storage used by the session manager (tests pass an in-memory implementation). */
export type SessionStorage = {
  load(): Promise<Session | null>;
  save(session: Session): Promise<void>;
  /** Resolves `true` when the item is gone or emptied; `false` when it may still be there. Never rejects. */
  erase(): Promise<boolean>;
};

/** Reads the single session item; any problem (missing, empty, malformed, unreadable) is `null`. */
export async function loadStoredSession(): Promise<Session | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY, OPTIONS);
    if (!raw) return null;
    return storedSessionSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Writes the whole item at once; rejects when the write fails. */
export async function saveStoredSession(session: Session): Promise<void> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session), OPTIONS);
}

/** Removes the item (AUTH-54): two attempts, then an empty overwrite. Never throws. */
export async function eraseStoredSession(): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY, OPTIONS);
      return true;
    } catch {
      // try again
    }
  }
  try {
    await SecureStore.setItemAsync(SESSION_KEY, '', OPTIONS);
    return true;
  } catch {
    return false;
  }
}

export const secureSessionStorage: SessionStorage = {
  load: loadStoredSession,
  save: saveStoredSession,
  erase: eraseStoredSession,
};
