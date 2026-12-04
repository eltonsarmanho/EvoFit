import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { refreshTokens } from '@/services/endpoints/auth';
import { secureSessionStorage } from '@/services/session/secure-session-store';
import { createSessionManager, type SessionEffects } from '@/services/session/session-manager';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { failFakeSecureStore, resetFakeSecureStore } from '../support/fake-secure-store';
import { createMemorySessionStorage } from '../support/memory-session-storage';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const BASE = 'http://api.test/api';
const TOKEN_401 = { status: 401, data: { detail: 'Token inválido ou expirado' } };
const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const session = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1', user };
const userB = { id: 8, name: 'Bia Lima', email: 'bia@example.com', admin: false, super_admin: false };
const tokensB = { accessToken: 'bbb.bbb.bbb', refreshToken: 'refresh-B' };

function refreshBody(n: number, extra: Record<string, unknown> = {}) {
  return { access_token: `new${n}.new${n}.new${n}`, refresh_token: `refresh-new${n}`, token_type: 'bearer', ...extra };
}

/** Lets every pending promise continuation and fake-adapter reply run. */
const flush = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
};

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
}

let fake: FakeAdapter;
let effects: SessionEffects;

function setup(options: { stored?: typeof session | null; secure?: boolean } = {}) {
  effects = { revoke: jest.fn(), resetCache: jest.fn() };
  const storage = options.secure
    ? secureSessionStorage
    : createMemorySessionStorage({ stored: options.stored === undefined ? session : options.stored });
  const manager = createSessionManager({ storage, effects });
  installAuthInterceptors(apiClient, { session: manager, baseUrl: BASE, refresh: refreshTokens, revoke: jest.fn() });
  return manager;
}

beforeEach(() => {
  resetFakeSecureStore();
  fake = installFakeAdapter(apiClient);
});
afterEach(() => fake.uninstall());

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected rejection');
}

describe('reactive refresh and single retry (AUTH-26)', () => {
  it('refreshes once with the in-memory refresh token, stores the pair and retries once with the new access token', async () => {
    const manager = setup();
    await manager.restore();
    fake.on('GET', '/diary/x', TOKEN_401, { data: { ok: 'retried' } });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1) });

    const response = await apiClient.get('/diary/x');

    expect(response.data).toEqual({ ok: 'retried' });
    expect(fake.calls.map((c) => `${c.method} ${c.url.replace(BASE, '')}`)).toEqual([
      'GET /diary/x',
      'POST /auth/mobile/refresh',
      'GET /diary/x',
    ]);
    expect(fake.calls[1].json).toEqual({ refresh_token: 'refresh-1' });
    expect(fake.calls[1].headers.authorization).toBeUndefined();
    expect(fake.calls[0].headers.authorization).toBe('Bearer aaa.bbb.ccc');
    expect(fake.calls[2].headers.authorization).toBe('Bearer new1.new1.new1');
    expect(manager.store.getState()).toMatchObject({
      status: 'authenticated',
      generation: 0,
      session: { accessToken: 'new1.new1.new1', refreshToken: 'refresh-new1', user },
    });
  });

  it('repeats the request with identical method, URL and JSON body', async () => {
    const manager = setup();
    await manager.restore();
    fake.on('POST', '/diary/exercise-executions', TOKEN_401, { status: 200, data: {} });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1) });

    await apiClient.post('/diary/exercise-executions', { schedule_id: 3, exercise_id: 9, load: '10-20-30kg' });

    const [original, , retry] = fake.calls;
    expect(retry.method).toBe('POST');
    expect(retry.url).toBe(original.url);
    expect(retry.json).toEqual({ schedule_id: 3, exercise_id: 9, load: '10-20-30kg' });
    expect(retry.json).toEqual(original.json);
    expect(retry.headers['content-type']).toBe(original.headers['content-type']);
  });

  it.each([2, 5])('shares one refresh among %i concurrent 401s and retries each exactly once', async (n) => {
    const manager = setup();
    await manager.restore();
    const gate = deferred();
    for (let i = 0; i < n; i += 1) fake.on('GET', `/diary/r${i}`, TOKEN_401, { data: { i } });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1), wait: gate.promise });

    const requests = Array.from({ length: n }, (_, i) => apiClient.get(`/diary/r${i}`));
    await flush(); // every request got its 401 while the refresh is still in flight
    gate.release();
    const responses = await Promise.all(requests);

    expect(responses.map((r) => r.data)).toEqual(Array.from({ length: n }, (_, i) => ({ i })));
    expect(fake.callsTo('POST', '/auth/mobile/refresh')).toHaveLength(1);
    for (let i = 0; i < n; i += 1) {
      const calls = fake.callsTo('GET', `/diary/r${i}`);
      expect(calls).toHaveLength(2);
      expect(calls[1].headers.authorization).toBe('Bearer new1.new1.new1');
    }
    expect(fake.calls).toHaveLength(2 * n + 1);
  });

  it('refreshes again for a later 401 once the previous refresh finished (single flight is not stuck)', async () => {
    const manager = setup();
    await manager.restore();
    fake.on('GET', '/diary/a', TOKEN_401, { data: 'a' });
    fake.on('GET', '/diary/b', TOKEN_401, { data: 'b' });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1) }, { data: refreshBody(2) });

    await apiClient.get('/diary/a');
    await apiClient.get('/diary/b');

    const refreshes = fake.callsTo('POST', '/auth/mobile/refresh');
    expect(refreshes).toHaveLength(2);
    expect(refreshes[0].json).toEqual({ refresh_token: 'refresh-1' });
    expect(refreshes[1].json).toEqual({ refresh_token: 'refresh-new1' });
    expect(fake.callsTo('GET', '/diary/b')[1].headers.authorization).toBe('Bearer new2.new2.new2');
  });
});

describe('a retry that is rejected again (AUTH-28)', () => {
  it('ends the session as expired, rejects with session_expired and never refreshes twice (exactly 3 calls)', async () => {
    const manager = setup();
    await manager.restore();
    fake.on('GET', '/diary/x', TOKEN_401, TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1) }, { data: refreshBody(2) });

    const error = await rejection(apiClient.get('/diary/x'));

    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(fake.calls).toHaveLength(3);
    expect(fake.callsTo('POST', '/auth/mobile/refresh')).toHaveLength(1);
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', session: null, endReason: 'expired' });
    expect(effects.revoke).not.toHaveBeenCalled(); // 'expired' does not revoke
  });

  it('does not end a newer session B that started before the retry got its 401', async () => {
    const manager = setup();
    await manager.restore();
    const retryGate = deferred();
    fake.on('GET', '/diary/x', TOKEN_401, { ...TOKEN_401, wait: retryGate.promise });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1) });

    const request = apiClient.get('/diary/x');
    await flush(); // retry of session A is now in flight, waiting on the gate
    expect(fake.calls).toHaveLength(3);

    manager.end('user'); // A ends...
    await manager.signIn(userB, tokensB); // ...and B starts
    (effects.revoke as jest.Mock).mockClear();
    (effects.resetCache as jest.Mock).mockClear();
    const stateB = manager.store.getState();
    retryGate.release();
    const error = await rejection(request);

    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(fake.calls).toHaveLength(3); // no second refresh, no second retry
    expect(manager.store.getState()).toBe(stateB);
    expect(manager.getCurrent()?.session).toEqual({ ...tokensB, user: userB });
    expect(effects.revoke).not.toHaveBeenCalled();
    expect(effects.resetCache).not.toHaveBeenCalled();
    expect(manager.store.getState().endReason).toBeNull();
  });

  it('refuses to send a retry that belongs to a session that is no longer the live one (never with B token)', async () => {
    const manager = setup();
    await manager.restore();
    manager.end('user');
    await manager.signIn(userB, tokensB);

    const error = await rejection(apiClient.request({ url: '/diary/x', retried: true, sessionGeneration: 0 }));

    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(fake.calls).toHaveLength(0);
  });
});

describe('a session without refresh token', () => {
  it('ends as expired and rejects with session_expired without calling refresh', async () => {
    const manager = setup({ stored: null });
    await manager.restore();
    await manager.signIn(user, { accessToken: 'aaa.bbb.ccc', refreshToken: '' });
    fake.on('GET', '/diary/x', TOKEN_401);

    const error = await rejection(apiClient.get('/diary/x'));

    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(fake.calls).toHaveLength(1);
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'expired' });
  });
});

describe('the user in the refresh body (AUTH-26)', () => {
  it('passes a valid user to applyRefreshed as the third argument and keeps it in memory', async () => {
    const manager = setup();
    await manager.restore();
    const applyRefreshed = jest.spyOn(manager, 'applyRefreshed');
    const renamed = { ...user, name: 'Ana Maria' };
    fake.on('GET', '/diary/x', TOKEN_401, { data: {} });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1, { user: renamed }) });

    await apiClient.get('/diary/x');

    expect(applyRefreshed).toHaveBeenCalledWith(0, { accessToken: 'new1.new1.new1', refreshToken: 'refresh-new1' }, renamed);
    expect(manager.getCurrent()?.session.user).toEqual(renamed);
  });

  it.each([
    ['malformed', { id: 'x' }],
    ['absent', undefined],
  ])('passes undefined when the user is %s and still retries the request', async (_label, badUser) => {
    const manager = setup();
    await manager.restore();
    const applyRefreshed = jest.spyOn(manager, 'applyRefreshed');
    fake.on('GET', '/diary/x', TOKEN_401, { data: { ok: true } });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1, badUser === undefined ? {} : { user: badUser }) });

    const response = await apiClient.get('/diary/x');

    expect(response.data).toEqual({ ok: true });
    expect(applyRefreshed).toHaveBeenCalledWith(0, { accessToken: 'new1.new1.new1', refreshToken: 'refresh-new1' }, undefined);
    expect(fake.callsTo('GET', '/diary/x')).toHaveLength(2);
    expect(manager.getCurrent()?.session.user).toEqual(user);
  });
});

describe('storage failure while saving the refreshed pair (AUTH-31)', () => {
  it('still retries once with the new access token and resolves, keeping the new pair in memory', async () => {
    const manager = setup({ secure: true });
    // authenticated through the real SecureStore, then writes start failing
    await manager.restore();
    await manager.signIn(user, { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1' });
    failFakeSecureStore('set');
    fake.on('GET', '/diary/x', TOKEN_401, { data: { ok: true } });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1) });

    const response = await apiClient.get('/diary/x');
    await flush();

    expect(response.data).toEqual({ ok: true });
    expect(fake.callsTo('GET', '/diary/x')).toHaveLength(2);
    expect(fake.callsTo('GET', '/diary/x')[1].headers.authorization).toBe('Bearer new1.new1.new1');
    expect(manager.getCurrent()?.session).toMatchObject({ accessToken: 'new1.new1.new1', refreshToken: 'refresh-new1' });
  });
});

describe('trainer in the refresh body (AUTH-63)', () => {
  it.each([
    ['admin', { ...user, admin: true }],
    ['super_admin', { ...user, super_admin: true }],
  ])('ends as trainer, revokes the NEW refresh token, does not retry and rejects with session_expired (%s)', async (_label, trainer) => {
    const manager = setup();
    await manager.restore();
    fake.on('GET', '/diary/x', TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1, { user: trainer }) });

    const error = await rejection(apiClient.get('/diary/x'));

    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(fake.callsTo('GET', '/diary/x')).toHaveLength(1);
    expect(fake.calls).toHaveLength(2);
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'trainer' });
    expect(effects.revoke).toHaveBeenCalledTimes(1);
    expect(effects.revoke).toHaveBeenCalledWith('refresh-new1');
  });
});
