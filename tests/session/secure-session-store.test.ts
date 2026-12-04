import * as fs from 'fs';
import * as path from 'path';

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import {
  SESSION_KEY,
  eraseStoredSession,
  loadStoredSession,
  saveStoredSession,
} from '@/services/session/secure-session-store';

import {
  clearFakeSecureStoreCalls,
  failFakeSecureStore,
  fakeSecureStoreCalls,
  peekFakeSecureStore,
  resetFakeSecureStore,
} from '../support/fake-secure-store';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const session = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-opaque', user };
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

beforeEach(async () => {
  resetFakeSecureStore();
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe('single item and options (AUTH-23)', () => {
  it('stores one item under evofit.session.v1 with the complete JSON', async () => {
    await saveStoredSession(session);
    expect(SESSION_KEY).toBe('evofit.session.v1');
    expect(JSON.parse(peekFakeSecureStore('evofit.session.v1') as string)).toEqual({
      accessToken: 'aaa.bbb.ccc',
      refreshToken: 'refresh-opaque',
      user,
    });
  });

  it('passes AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY on read, write, remove and the empty overwrite', async () => {
    await saveStoredSession(session);
    await loadStoredSession();
    await eraseStoredSession();
    await saveStoredSession(session);
    failFakeSecureStore('delete', 2);
    await eraseStoredSession();

    const calls = fakeSecureStoreCalls();
    const ops = new Set(calls.map((call) => call.op));
    expect(ops).toEqual(new Set(['get', 'set', 'delete']));
    expect(calls.some((call) => call.op === 'set' && call.value === '')).toBe(true);
    expect(SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY).not.toBe(SecureStore.AFTER_FIRST_UNLOCK);
    for (const call of calls) {
      expect(call.key).toBe('evofit.session.v1');
      expect(call.options).toEqual(OPTIONS);
    }
  });

  it('never touches AsyncStorage', async () => {
    await saveStoredSession(session);
    await loadStoredSession();
    await eraseStoredSession();
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(AsyncStorage.getItem).not.toHaveBeenCalled();
    expect(AsyncStorage.multiSet).not.toHaveBeenCalled();
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
});

describe('loadStoredSession (AUTH-16, AUTH-17)', () => {
  it('returns the session for a valid item', async () => {
    await saveStoredSession(session);
    await expect(loadStoredSession()).resolves.toEqual(session);
  });

  const valid = { accessToken: 'aaa.bbb.ccc', refreshToken: 'r', user };
  it.each([
    ['an empty string', ''],
    ['invalid JSON', '{not json'],
    ['an item without keys', '{}'],
    ['a malformed access token', JSON.stringify({ ...valid, accessToken: 'aaa.bbb' })],
    ['an invalid user', JSON.stringify({ ...valid, user: { ...user, id: 'seven' } })],
  ])('returns null for %s', async (_label, raw) => {
    await SecureStore.setItemAsync(SESSION_KEY, raw);
    await expect(loadStoredSession()).resolves.toBeNull();
  });

  it('returns null when there is no item', async () => {
    await expect(loadStoredSession()).resolves.toBeNull();
  });

  it('returns null, without throwing, when reading fails', async () => {
    await saveStoredSession(session);
    failFakeSecureStore('get', 1);
    await expect(loadStoredSession()).resolves.toBeNull();
  });
});

describe('saveStoredSession', () => {
  it('writes the complete item with a single setItemAsync', async () => {
    await saveStoredSession(session);
    const sets = fakeSecureStoreCalls('set');
    expect(sets).toHaveLength(1);
    expect(JSON.parse(sets[0].value as string)).toEqual(session);
    expect(fakeSecureStoreCalls('delete')).toHaveLength(0);
  });

  it('propagates the error when the write fails', async () => {
    failFakeSecureStore('set', 1);
    await expect(saveStoredSession(session)).rejects.toThrow();
    expect(peekFakeSecureStore(SESSION_KEY)).toBeUndefined();
  });
});

describe('eraseStoredSession (AUTH-54)', () => {
  beforeEach(async () => {
    await saveStoredSession(session);
    clearFakeSecureStoreCalls();
  });

  it('removal ok: 1 delete, 0 set, true', async () => {
    await expect(eraseStoredSession()).resolves.toBe(true);
    expect(fakeSecureStoreCalls('delete')).toHaveLength(1);
    expect(fakeSecureStoreCalls('set')).toHaveLength(0);
    expect(peekFakeSecureStore(SESSION_KEY)).toBeUndefined();
  });

  it('first removal fails, second ok: 2 deletes, 0 sets, true', async () => {
    failFakeSecureStore('delete', 1);
    await expect(eraseStoredSession()).resolves.toBe(true);
    expect(fakeSecureStoreCalls('delete')).toHaveLength(2);
    expect(fakeSecureStoreCalls('set')).toHaveLength(0);
    expect(peekFakeSecureStore(SESSION_KEY)).toBeUndefined();
  });

  it('both removals fail: 2 deletes and one empty overwrite, true, and load returns null', async () => {
    failFakeSecureStore('delete');
    await expect(eraseStoredSession()).resolves.toBe(true);
    expect(fakeSecureStoreCalls('delete')).toHaveLength(2);
    const sets = fakeSecureStoreCalls('set');
    expect(sets).toHaveLength(1);
    expect(sets[0]).toMatchObject({ key: SESSION_KEY, value: '', options: OPTIONS });
    await expect(loadStoredSession()).resolves.toBeNull();
  });

  it('removals and overwrite all fail: 2 + 1 calls, false, never throws', async () => {
    failFakeSecureStore('delete');
    failFakeSecureStore('set');
    await expect(eraseStoredSession()).resolves.toBe(false);
    expect(fakeSecureStoreCalls('delete')).toHaveLength(2);
    expect(fakeSecureStoreCalls('set')).toHaveLength(1);
  });
});

describe('persistence and Android backup (AUTH-23)', () => {
  it('keeps the fake data across jest.resetModules()', async () => {
    await saveStoredSession(session);
    jest.resetModules();
    const reloaded = jest.requireActual<typeof import('@/services/session/secure-session-store')>(
      '@/services/session/secure-session-store',
    );
    await expect(reloaded.loadStoredSession()).resolves.toEqual(session);
  });

  it('keeps the expo-secure-store plugin in app.json with Android backup configuration on', () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'app.json'), 'utf8')) as {
      expo: { plugins: (string | [string, Record<string, unknown>?])[] };
    };
    const entry = appJson.expo.plugins.find((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === 'expo-secure-store');
    expect(entry).toBeDefined();
    if (Array.isArray(entry)) expect(entry[1]?.configureAndroidBackup).not.toBe(false);
  });
});
