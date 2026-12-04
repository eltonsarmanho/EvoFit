import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { apiClient } from '@/services/api/client';
import { refreshTokens } from '@/services/endpoints/auth';
import { createSessionManager, type SessionEffects } from '@/services/session/session-manager';

import { installFakeAdapter, type FakeAdapter, type FakeReply } from '../support/fake-adapter';
import { createMemorySessionStorage, type MemorySessionStorage } from '../support/memory-session-storage';

const BASE = 'http://api.test/api';
const TOKEN_401 = { status: 401, data: { detail: 'Token inválido ou expirado' } };
const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const session = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1', user };
const userB = { id: 8, name: 'Bia Lima', email: 'bia@example.com', admin: false, super_admin: false };
const tokensB = { accessToken: 'bbb.bbb.bbb', refreshToken: 'refresh-B' };

function refreshBody(n: number, extra: Record<string, unknown> = {}) {
  return { access_token: `new${n}.new${n}.new${n}`, refresh_token: `refresh-new${n}`, token_type: 'bearer', ...extra };
}

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
};

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected rejection');
}

let fake: FakeAdapter;
let effects: SessionEffects;
let storage: MemorySessionStorage;
let revoke: jest.Mock;
let manager: ReturnType<typeof createSessionManager>;

async function setup() {
  effects = { revoke: jest.fn(), resetCache: jest.fn() };
  storage = createMemorySessionStorage({ stored: session });
  revoke = jest.fn();
  manager = createSessionManager({ storage, effects });
  installAuthInterceptors(apiClient, { session: manager, baseUrl: BASE, refresh: refreshTokens, revoke });
  await manager.restore();
}

beforeEach(() => {
  fake = installFakeAdapter(apiClient);
});
afterEach(() => fake.uninstall());

describe('refresh answered 401 (AUTH-29)', () => {
  it.each([
    ['the token-invalid detail', { status: 401, data: { detail: 'Token inválido ou expirado' } }],
    ['another detail (a session older than 90 days)', { status: 401, data: { detail: 'Sessão expirada' } }],
  ])('with %s, ends as expired once with the generation, rejects every waiter and retries none', async (_label, reply) => {
    await setup();
    const end = jest.spyOn(manager, 'end');
    const gate = deferred();
    fake.on('GET', '/diary/a', TOKEN_401);
    fake.on('GET', '/diary/b', TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { ...reply, wait: gate.promise });

    const a = apiClient.get('/diary/a');
    const b = apiClient.get('/diary/b');
    await flush();
    gate.release();
    const errors = await Promise.all([rejection(a), rejection(b)]);

    expect(errors).toEqual([expect.objectContaining({ kind: 'session_expired' }), expect.objectContaining({ kind: 'session_expired' })]);
    expect(end).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledWith('expired', 0);
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'expired' });
    expect(fake.calls).toHaveLength(3); // a, b, one refresh: nothing retried
  });
});

describe('refresh failed without a definitive answer (AUTH-30)', () => {
  const failures: [string, FakeReply][] = [
    ['a network error', { networkError: true }],
    ['a timeout', { timeout: true }],
    ['a 500', { status: 500 }],
    ['a 503', { status: 503 }],
    ['a 429', { status: 429, headers: { 'Retry-After': '30' } }],
    ['a 404', { status: 404 }],
    ['a 200 without access_token', { data: { refresh_token: 'r', token_type: 'bearer' } }],
    ['a 200 without refresh_token', { data: { access_token: 'a.b.c', token_type: 'bearer' } }],
  ];

  it.each(failures)('keeps the session and tokens and rejects with network on %s; the next token 401 refreshes again', async (_label, reply) => {
    await setup();
    const end = jest.spyOn(manager, 'end');
    const before = manager.store.getState();
    const storedBefore = storage.stored();
    fake.on('GET', '/diary/x', TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', reply);

    const error = await rejection(apiClient.get('/diary/x'));
    await flush();

    expect(error).toMatchObject({ kind: 'network' });
    expect(error).not.toMatchObject({ kind: 'session_expired' });
    expect(end).not.toHaveBeenCalled();
    expect(manager.store.getState()).toBe(before);
    expect(storage.stored()).toBe(storedBefore);
    expect(storage.log).toHaveLength(0);
    expect(fake.callsTo('GET', '/diary/x')).toHaveLength(1); // not repeated

    // the single flight is free again: the next token 401 tries to refresh
    fake.on('GET', '/diary/y', TOKEN_401, { data: { ok: true } });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1) });
    const response = await apiClient.get('/diary/y');
    expect(response.data).toEqual({ ok: true });
    expect(fake.callsTo('POST', '/auth/mobile/refresh')).toHaveLength(2);
    expect(fake.callsTo('POST', '/auth/mobile/refresh')[1].json).toEqual({ refresh_token: 'refresh-1' });
  });

  it('rejects every waiter of the same flight with network', async () => {
    await setup();
    const gate = deferred();
    fake.on('GET', '/diary/a', TOKEN_401);
    fake.on('GET', '/diary/b', TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { networkError: true, wait: gate.promise });

    const a = apiClient.get('/diary/a');
    const b = apiClient.get('/diary/b');
    await flush();
    gate.release();

    const errors = await Promise.all([rejection(a), rejection(b)]);
    expect(errors).toEqual([expect.objectContaining({ kind: 'network' }), expect.objectContaining({ kind: 'network' })]);
    expect(fake.callsTo('POST', '/auth/mobile/refresh')).toHaveLength(1);
  });
});

describe('session ended during the refresh (AUTH-32, AUTH-58)', () => {
  it('discards a 200, retries nothing, rejects session_expired and revokes the received refresh token exactly once', async () => {
    await setup();
    const gate = deferred();
    fake.on('GET', '/diary/x', TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1), wait: gate.promise });

    const request = apiClient.get('/diary/x');
    await flush();
    manager.end('user');
    await flush();
    gate.release();
    const error = await rejection(request);
    await flush();

    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(fake.calls).toHaveLength(2); // original + refresh, no retry
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', session: null, endReason: 'user' });
    expect(storage.stored()).toBeNull(); // the discarded pair was never written
    expect(storage.log.some((entry) => entry.op === 'save')).toBe(false);
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('refresh-new1');
  });

  it('does not revoke when the discarded 200 carries no refresh_token', async () => {
    await setup();
    const gate = deferred();
    fake.on('GET', '/diary/x', TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { data: { access_token: 'a.b.c', token_type: 'bearer' }, wait: gate.promise });

    const request = apiClient.get('/diary/x');
    await flush();
    manager.end('user');
    gate.release();
    const error = await rejection(request);

    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(revoke).not.toHaveBeenCalled();
  });

  it.each([
    [
      'rejects (handler attached to the returned promise)',
      (markUsed: () => void) =>
        revoke.mockImplementation(() => ({
          then(_resolve: unknown, reject: (reason: unknown) => void) {
            markUsed();
            reject(new Error('segredo'));
          },
        })),
    ],
    [
      'throws synchronously',
      (markUsed: () => void) =>
        revoke.mockImplementation(() => {
          markUsed();
          throw new Error('segredo');
        }),
    ],
  ])('a revoke that %s does not become an unhandled error and the waiters still get session_expired', async (_label, program) => {
    await setup();
    let adopted = false;
    program(() => {
      adopted = true;
    });
    const gate = deferred();
    fake.on('GET', '/diary/x', TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1), wait: gate.promise });

    const request = apiClient.get('/diary/x');
    await flush();
    manager.end('user');
    gate.release();
    const error = await rejection(request);
    await flush();

    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(adopted).toBe(true);
    expect(JSON.stringify(error)).not.toContain('segredo');
  });
});

describe('a request of session A that gets the token 401 after B started (AUTH-50)', () => {
  it('rejects session_expired without refreshing, retrying or ending B', async () => {
    await setup();
    const gate = deferred();
    fake.on('GET', '/diary/x', { ...TOKEN_401, wait: gate.promise });

    const request = apiClient.get('/diary/x');
    await flush();
    manager.end('user');
    await manager.signIn(userB, tokensB);
    (effects.revoke as jest.Mock).mockClear();
    (effects.resetCache as jest.Mock).mockClear();
    const stateB = manager.store.getState();
    gate.release();
    const error = await rejection(request);
    await flush();

    expect(error).toMatchObject({ kind: 'session_expired' });
    expect(fake.calls).toHaveLength(1); // no refresh, no retry
    expect(manager.store.getState()).toBe(stateB);
    expect(manager.getCurrent()?.session).toEqual({ ...tokensB, user: userB });
    expect(effects.revoke).not.toHaveBeenCalled();
    expect(effects.resetCache).not.toHaveBeenCalled();
    expect(revoke).not.toHaveBeenCalled();
  });
});

describe('stale-session matrix (AUTH-32, AUTH-50, AUTH-58)', () => {
  const answers: [string, FakeReply, boolean][] = [
    ['200', { data: refreshBody(1) }, true],
    ['401', { status: 401, data: { detail: 'Sessão inválida' } }, false],
    ['a network error', { networkError: true }, false],
    ['a 500', { status: 500 }, false],
  ];
  const scenarios: [string, boolean][] = [
    ['A ended and B started', true],
    ['A ended without B', false],
  ];

  describe.each(scenarios)('%s', (_scenario, withB) => {
    it.each(answers)('refresh answering %s leaves the current state untouched', async (_label, reply, revokesNewToken) => {
      await setup();
      const gate = deferred();
      fake.on('GET', '/diary/x', TOKEN_401);
      fake.on('POST', '/auth/mobile/refresh', { ...reply, wait: gate.promise });

      const request = apiClient.get('/diary/x');
      await flush();
      manager.end('user');
      if (withB) await manager.signIn(userB, tokensB);
      await flush();
      (effects.revoke as jest.Mock).mockClear();
      (effects.resetCache as jest.Mock).mockClear();
      const state = manager.store.getState();
      const stored = storage.stored();
      const erasesBefore = storage.attempts.erase;
      const savesBefore = storage.attempts.save;

      gate.release();
      const error = await rejection(request);
      await flush();

      expect(error).toMatchObject({ kind: 'session_expired' });
      expect(fake.calls).toHaveLength(2); // original + refresh; nothing retried
      expect(manager.store.getState()).toBe(state);
      expect(storage.stored()).toBe(stored);
      expect(storage.attempts.erase).toBe(erasesBefore);
      expect(storage.attempts.save).toBe(savesBefore);
      expect(effects.resetCache).not.toHaveBeenCalled();
      expect(effects.revoke).not.toHaveBeenCalled();
      if (withB) expect(manager.getCurrent()?.session).toEqual({ ...tokensB, user: userB });
      else expect(manager.getCurrent()).toBeNull();
      if (revokesNewToken) {
        expect(revoke).toHaveBeenCalledTimes(1);
        expect(revoke).toHaveBeenCalledWith('refresh-new1');
      } else {
        expect(revoke).not.toHaveBeenCalled();
      }
    });
  });
});

describe('a refresh flight per session (AUTH-27, AUTH-50)', () => {
  it('B makes its own refresh with its own token; A finishing later neither overwrites nor clears the flight of B', async () => {
    await setup();
    const gateA = deferred();
    const gateB = deferred();
    fake.on('GET', '/diary/a', TOKEN_401);
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(1), wait: gateA.promise });

    const requestA = apiClient.get('/diary/a');
    await flush(); // A's refresh is pending
    manager.end('user');
    await manager.signIn(userB, tokensB);

    fake.on('GET', '/diary/b1', TOKEN_401, { data: 'b1' });
    fake.on('GET', '/diary/b2', TOKEN_401, { data: 'b2' });
    fake.on('POST', '/auth/mobile/refresh', { data: refreshBody(2), wait: gateB.promise });
    const requestB1 = apiClient.get('/diary/b1');
    await flush();

    const refreshes = fake.callsTo('POST', '/auth/mobile/refresh');
    expect(refreshes).toHaveLength(2); // B did not join A's promise
    expect(refreshes[1].json).toEqual({ refresh_token: 'refresh-B' });

    gateA.release(); // A concludes first
    const errorA = await rejection(requestA);
    await flush();
    expect(errorA).toMatchObject({ kind: 'session_expired' });

    // B's flight is still the registered one: a second B request joins it (no third refresh)
    const requestB2 = apiClient.get('/diary/b2');
    await flush();
    expect(fake.callsTo('POST', '/auth/mobile/refresh')).toHaveLength(2);

    gateB.release();
    const [b1, b2] = await Promise.all([requestB1, requestB2]);
    expect([b1.data, b2.data]).toEqual(['b1', 'b2']);
    expect(fake.callsTo('GET', '/diary/b1')[1].headers.authorization).toBe('Bearer new2.new2.new2');
    expect(fake.callsTo('GET', '/diary/b2')[1].headers.authorization).toBe('Bearer new2.new2.new2');
    expect(manager.getCurrent()?.session).toEqual({
      accessToken: 'new2.new2.new2',
      refreshToken: 'refresh-new2',
      user: userB,
    });
  });
});
