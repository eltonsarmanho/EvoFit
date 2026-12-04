import AsyncStorage from '@react-native-async-storage/async-storage';

import { eraseResidualSessionOnFirstRun } from '@/services/session/first-run';
import { SESSION_KEY, saveStoredSession } from '@/services/session/secure-session-store';

import {
  failFakeSecureStore,
  fakeSecureStoreCalls,
  peekFakeSecureStore,
  resetFakeSecureStore,
} from '../support/fake-secure-store';

// No jest.mock for AsyncStorage here: the global setup file provides it (AUTH-43 test infra).
jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const mocked = jest.mocked;
const FLAG_KEY = 'evofit.first-run.v1';
const user = { id: 7, name: 'Ana', email: 'ana@example.com', admin: false, super_admin: false };
const session = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-opaque', user };

beforeEach(async () => {
  resetFakeSecureStore();
  await AsyncStorage.clear();
  jest.clearAllMocks();
  await saveStoredSession(session);
});

describe('eraseResidualSessionOnFirstRun (AUTH-43)', () => {
  it('erases the session and only then writes the flag when the flag is absent', async () => {
    const sessionWhenFlagWritten: (string | undefined)[] = [];
    mocked(AsyncStorage.setItem).mockImplementationOnce(async (key, value) => {
      sessionWhenFlagWritten.push(peekFakeSecureStore(SESSION_KEY));
      await AsyncStorage.multiSet([[key, value]]);
    });

    await eraseResidualSessionOnFirstRun();

    expect(peekFakeSecureStore(SESSION_KEY)).toBeUndefined();
    expect(sessionWhenFlagWritten).toEqual([undefined]);
    expect(await AsyncStorage.getItem(FLAG_KEY)).not.toBeNull();
  });

  it('does nothing when the flag is present', async () => {
    await AsyncStorage.setItem(FLAG_KEY, '1');
    jest.clearAllMocks();
    await eraseResidualSessionOnFirstRun();
    expect(fakeSecureStoreCalls('delete')).toHaveLength(0);
    expect(fakeSecureStoreCalls('set').filter((call) => call.value === '')).toHaveLength(0);
    expect(peekFakeSecureStore(SESSION_KEY)).toBeDefined();
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });

  it('keeps the session and writes nothing when reading the flag fails', async () => {
    mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('read failed'));
    await expect(eraseResidualSessionOnFirstRun()).resolves.toBeUndefined();
    expect(fakeSecureStoreCalls('delete')).toHaveLength(0);
    expect(peekFakeSecureStore(SESSION_KEY)).toBeDefined();
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });

  it('does not write the flag when the removal fails', async () => {
    failFakeSecureStore('delete');
    failFakeSecureStore('set');
    await expect(eraseResidualSessionOnFirstRun()).resolves.toBeUndefined();
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(FLAG_KEY)).toBeNull();
  });

  it('propagates nothing when writing the flag fails, and retries on the next launch', async () => {
    mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('write failed'));
    await expect(eraseResidualSessionOnFirstRun()).resolves.toBeUndefined();
    expect(peekFakeSecureStore(SESSION_KEY)).toBeUndefined();
    expect(await AsyncStorage.getItem(FLAG_KEY)).toBeNull();

    // Next launch: the flag is still absent, so a session stored meanwhile is erased again.
    await saveStoredSession(session);
    await eraseResidualSessionOnFirstRun();
    expect(peekFakeSecureStore(SESSION_KEY)).toBeUndefined();
    expect(await AsyncStorage.getItem(FLAG_KEY)).not.toBeNull();
  });

  it('never throws, even when the flag read, the removal and the flag write all fail', async () => {
    mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('read failed'));
    await expect(eraseResidualSessionOnFirstRun()).resolves.toBeUndefined();

    failFakeSecureStore('delete');
    failFakeSecureStore('set');
    await expect(eraseResidualSessionOnFirstRun()).resolves.toBeUndefined();
  });

  it('runs with the global AsyncStorage mock registered in jest setupFiles, after setup-env', () => {
    const { setupFiles } = jest.requireActual<{ setupFiles: string[] }>('../../jest.config.js');
    const envIndex = setupFiles.findIndex((file) => file.endsWith('tests/setup-env.js'));
    const storageIndex = setupFiles.findIndex((file) => file.endsWith('tests/setup-async-storage.js'));
    expect(envIndex).toBeGreaterThanOrEqual(0);
    expect(storageIndex).toBeGreaterThan(envIndex);
    expect(jest.isMockFunction(AsyncStorage.getItem)).toBe(true);
  });
});
