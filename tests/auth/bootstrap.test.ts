import AsyncStorage from '@react-native-async-storage/async-storage';

import { startSession } from '@/features/auth/bootstrap';
import { sessionManager } from '@/features/auth/session';
import { apiClient } from '@/services/api/client';
import { queryClient } from '@/services/query/query-client';

import { installFakeAdapter, type FakeAdapter, type FakeReply } from '../support/fake-adapter';
import { fakeSecureStoreCalls, peekFakeSecureStore, resetFakeSecureStore, setItemAsync } from '../support/fake-secure-store';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const SESSION_KEY = 'evofit.session.v1';
const FIRST_RUN_KEY = 'evofit.first-run.v1';
const TOKEN_401 = { status: 401, data: { detail: 'Token inválido ou expirado' } };
const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const stored = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1', user };
const userB = { id: 8, name: 'Bia Lima', email: 'bia@example.com', admin: false, super_admin: false };
const ME = '/auth/mobile/me';

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
};

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
}

async function seed(session: typeof stored | null = stored) {
  if (session) await setItemAsync(SESSION_KEY, JSON.stringify(session));
}

function storedItem() {
  const raw = peekFakeSecureStore(SESSION_KEY);
  return raw ? JSON.parse(raw) : raw;
}

let fake: FakeAdapter;

beforeEach(async () => {
  resetFakeSecureStore();
  await AsyncStorage.clear();
  await AsyncStorage.setItem(FIRST_RUN_KEY, '1'); // not the first launch, unless a test removes it
  await resetAppForTest();
  fake = installFakeAdapter(apiClient);
});
afterEach(async () => {
  await flush();
  jest.restoreAllMocks();
  fake.uninstall();
});

describe('first-run cleanup before restore (AUTH-43)', () => {
  it('runs before restore: a residual session on the first launch is erased and never restored', async () => {
    await AsyncStorage.removeItem(FIRST_RUN_KEY);
    await seed();

    await startSession();

    expect(sessionManager.store.getState().status).toBe('anonymous');
    expect(storedItem()).toBeFalsy();
    const ops = fakeSecureStoreCalls().map((call) => call.op);
    expect(ops.indexOf('delete')).toBeGreaterThanOrEqual(0);
    expect(ops.indexOf('delete')).toBeLessThan(ops.indexOf('get')); // erase first, then the restore read
    expect(fake.callsTo('GET', ME)).toHaveLength(0);
  });

  it('a failing cleanup does not stop the restore', async () => {
    await seed();
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('flag unreadable'));
    fake.on('GET', ME, { data: user });

    await startSession();

    expect(sessionManager.store.getState()).toMatchObject({ status: 'authenticated', session: stored });
  });
});

describe('profile refresh in the background (AUTH-20, AUTH-22)', () => {
  it('calls /me exactly once per launch even when startSession is called twice, and is authenticated before /me answers', async () => {
    await seed();
    const gate = deferred();
    fake.on('GET', ME, { data: user, wait: gate.promise });

    const first = startSession();
    const second = startSession();
    expect(second).toBe(first);
    await Promise.all([first, second]);
    await flush();

    expect(sessionManager.store.getState()).toMatchObject({ status: 'authenticated', session: stored });
    expect(fake.callsTo('GET', ME)).toHaveLength(1); // sent, and still waiting for the answer
    expect(fake.calls).toHaveLength(1); // restore itself made no network call
    gate.release();
    await flush();
    expect(fake.callsTo('GET', ME)).toHaveLength(1);
  });

  it('does not call /me without a stored session', async () => {
    await startSession();
    await flush();

    expect(sessionManager.store.getState().status).toBe('anonymous');
    expect(fake.calls).toHaveLength(0);
  });

  it('a valid 200 updates name and e-mail in memory and in the stored item', async () => {
    await seed();
    fake.on('GET', ME, { data: { ...user, name: 'Ana Maria', email: 'ana.maria@example.com' } });

    await startSession();
    await flush();

    const expected = { ...user, name: 'Ana Maria', email: 'ana.maria@example.com' };
    expect(sessionManager.getCurrent()?.session.user).toEqual(expected);
    expect(storedItem().user).toEqual(expected);
    expect(storedItem().refreshToken).toBe('refresh-1');
  });

  it.each([
    ['admin', { ...user, admin: true }],
    ['super_admin', { ...user, super_admin: true }],
  ])('a 200 with %s ends the session as trainer: item erased, server logout called', async (_label, trainer) => {
    await seed();
    fake.on('GET', ME, { data: trainer });
    fake.on('POST', '/auth/mobile/logout', { status: 204 });

    await startSession();
    await flush();

    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'trainer' });
    expect(storedItem()).toBeFalsy();
    const logouts = fake.callsTo('POST', '/auth/mobile/logout');
    expect(logouts).toHaveLength(1);
    expect(logouts[0].json).toEqual({ refresh_token: 'refresh-1' });
  });

  const failures: [string, FakeReply][] = [
    ['a 500', { status: 500 }],
    ['a 503', { status: 503 }],
    ['a network error', { networkError: true }],
    ['a timeout', { timeout: true }],
    ['a 404', { status: 404 }],
    ['an invalid body', { data: { id: 'x' } }],
  ];
  it.each(failures)('keeps the session untouched and throws nothing on %s', async (_label, reply) => {
    await seed();
    fake.on('GET', ME, reply);

    await expect(startSession()).resolves.toBeUndefined();
    await flush();

    expect(sessionManager.store.getState()).toMatchObject({ status: 'authenticated', generation: 0, session: stored, endReason: null });
    expect(storedItem()).toEqual(stored);
    expect(fake.calls).toHaveLength(1);
  });
});

describe('/me with a rejected token follows the interceptor refresh flow (AUTH-20)', () => {
  it('refreshes, retries /me and then updates the user', async () => {
    await seed();
    fake.on('GET', ME, TOKEN_401, { data: { ...user, name: 'Ana Maria' } });
    fake.on('POST', '/auth/mobile/refresh', { data: { access_token: 'n.n.n', refresh_token: 'rt-new', token_type: 'bearer' } });

    await startSession();
    await flush();

    expect(fake.callsTo('GET', ME)).toHaveLength(2);
    expect(fake.callsTo('GET', ME)[1].headers.authorization).toBe('Bearer n.n.n');
    expect(sessionManager.getCurrent()?.session).toEqual({
      accessToken: 'n.n.n',
      refreshToken: 'rt-new',
      user: { ...user, name: 'Ana Maria' },
    });
    expect(storedItem()).toMatchObject({ accessToken: 'n.n.n', refreshToken: 'rt-new', user: { name: 'Ana Maria' } });
  });

  it('a refresh answered 401 ends the session as expired (login with the expired notice)', async () => {
    await seed();
    fake.on('GET', ME, TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { status: 401, data: { detail: 'Sessão inválida' } });

    await startSession();
    await flush();

    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'expired' });
    expect(storedItem()).toBeFalsy();
  });
});

describe('a /me answer that arrives after the account changed (AUTH-50, AUTH-21)', () => {
  async function accountSwitchDuring(me: FakeReply) {
    await seed();
    const gate = deferred();
    fake.on('GET', ME, { ...me, wait: gate.promise });
    fake.on('POST', '/auth/mobile/logout', { status: 204 }, { status: 204 });

    await startSession();
    await flush(); // /me of account A is in flight
    sessionManager.end('user');
    await sessionManager.signIn(userB, { accessToken: 'bbb.bbb.bbb', refreshToken: 'refresh-B' });
    await flush();
    gate.release();
    await flush();
  }

  it('a student 200 of account A does not change the name or e-mail of account B', async () => {
    await accountSwitchDuring({ data: { ...user, name: 'Nome da conta A', email: 'a-novo@example.com' } });

    expect(sessionManager.getCurrent()?.session.user).toEqual(userB);
    expect(storedItem()).toEqual({ accessToken: 'bbb.bbb.bbb', refreshToken: 'refresh-B', user: userB });
  });

  it.each([
    ['admin', { ...user, admin: true }],
    ['super_admin', { ...user, super_admin: true }],
  ])('a trainer 200 (%s) of account A does not end account B', async (_label, trainer) => {
    await accountSwitchDuring({ data: trainer });

    expect(sessionManager.store.getState()).toMatchObject({ status: 'authenticated', endReason: null });
    expect(sessionManager.getCurrent()?.session.user).toEqual(userB);
    expect(storedItem()).toEqual({ accessToken: 'bbb.bbb.bbb', refreshToken: 'refresh-B', user: userB });
    // the only logout is A's own (end('user')); B's token and the trainer path never revoke
    const logouts = fake.callsTo('POST', '/auth/mobile/logout');
    expect(logouts.map((c) => c.json)).toEqual([{ refresh_token: 'refresh-1' }]);
  });
});

describe('resetAppForTest', () => {
  it('lets startSession run again and call /me again, keeping the stored data', async () => {
    await seed();
    fake.on('GET', ME, { data: user }, { data: user });

    await startSession();
    await flush();
    expect(fake.callsTo('GET', ME)).toHaveLength(1);

    await resetAppForTest();
    expect(sessionManager.store.getState()).toEqual({ status: 'restoring', generation: 0, session: null, endReason: null });
    expect(storedItem()).toEqual(stored); // the device storage survived
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

    await startSession();
    await flush();
    expect(fake.callsTo('GET', ME)).toHaveLength(2);
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });
});
