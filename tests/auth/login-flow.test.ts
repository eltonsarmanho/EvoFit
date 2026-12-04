import * as fs from 'fs';
import * as path from 'path';

import { performLogin } from '@/features/auth/login-flow';
import { sessionManager } from '@/features/auth/session';
import { apiClient } from '@/services/api/client';
import { queryClient } from '@/services/query/query-client';

import { installFakeAdapter, type FakeAdapter, type FakeReply } from '../support/fake-adapter';
import { failFakeSecureStore, fakeSecureStoreCalls, peekFakeSecureStore, resetFakeSecureStore } from '../support/fake-secure-store';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const SESSION_KEY = 'evofit.session.v1';
const PASSWORD = ' s3nh4 com espaços ';
const student = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const loginBody = (user = student) => ({
  access_token: 'aaa.bbb.ccc',
  refresh_token: 'refresh-received',
  token_type: 'bearer',
  expires_in: 900,
  user,
});

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
};

let fake: FakeAdapter;

beforeEach(async () => {
  resetFakeSecureStore();
  queryClient.clear();
  sessionManager.store.setState({ status: 'restoring', generation: 0, session: null, endReason: null }, true);
  fake = installFakeAdapter(apiClient);
  await sessionManager.restore(); // anonymous
});
afterEach(async () => {
  await flush();
  jest.restoreAllMocks();
  fake.uninstall();
});

function expectNothingStored() {
  expect(sessionManager.store.getState().status).toBe('anonymous');
  expect(sessionManager.getCurrent()).toBeNull();
  expect(peekFakeSecureStore(SESSION_KEY)).toBeUndefined();
  expect(fakeSecureStoreCalls('set')).toHaveLength(0);
}

describe('a student logs in (AUTH-02, AUTH-06, AUTH-11)', () => {
  it('calls login with the trimmed e-mail and the untouched password, signs in and resolves {ok: true}', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody() });
    const signIn = jest.spyOn(sessionManager, 'signIn');

    const outcome = await performLogin('  ana@example.com  ', PASSWORD);

    expect(outcome).toEqual({ ok: true });
    expect(fake.callsTo('POST', '/auth/mobile/login')[0].json).toEqual({ email: 'ana@example.com', password: PASSWORD });
    expect(sessionManager.store.getState()).toMatchObject({
      status: 'authenticated',
      session: { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-received', user: student },
    });
    expect(signIn).toHaveBeenCalledWith(student, { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-received' });
  });

  it('keeps the password out of the manager state, the stored item, the signIn arguments and the query caches', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody() });
    const signIn = jest.spyOn(sessionManager, 'signIn');

    await performLogin('ana@example.com', PASSWORD);
    await flush();

    const everywhere = JSON.stringify([
      sessionManager.store.getState(),
      peekFakeSecureStore(SESSION_KEY),
      signIn.mock.calls,
      queryClient.getQueryCache().getAll().map((q) => [q.queryKey, q.state.data]),
      queryClient.getMutationCache().getAll().map((m) => [m.state.variables, m.state.data]),
    ]);
    expect(peekFakeSecureStore(SESSION_KEY)).toContain('refresh-received'); // the item really exists
    expect(everywhere).not.toContain('s3nh4');
  });
});

describe('failures keep the manager anonymous and store nothing (AUTH-07, 09, 10, 11, 48)', () => {
  const failures: [string, FakeReply, { ok: false; reason: string; retryAfter?: number }][] = [
    ['401', { status: 401, data: { detail: 'Credenciais inválidas' } }, { ok: false, reason: 'invalid_credentials' }],
    ['422', { status: 422, data: { detail: [{ msg: 'x' }] } }, { ok: false, reason: 'invalid_email' }],
    ['429 with Retry-After', { status: 429, headers: { 'Retry-After': '17' } }, { ok: false, reason: 'rate_limited', retryAfter: 17 }],
    ['429 without Retry-After', { status: 429 }, { ok: false, reason: 'rate_limited', retryAfter: 60 }],
    ['429 with an invalid Retry-After', { status: 429, headers: { 'Retry-After': 'abc' } }, { ok: false, reason: 'rate_limited', retryAfter: 60 }],
    ['503', { status: 503 }, { ok: false, reason: 'unavailable' }],
    ['a network error', { networkError: true }, { ok: false, reason: 'network' }],
    ['a timeout', { timeout: true }, { ok: false, reason: 'network' }],
    ['a 500', { status: 500 }, { ok: false, reason: 'generic' }],
    ['a 404', { status: 404 }, { ok: false, reason: 'generic' }],
    ['a 403', { status: 403 }, { ok: false, reason: 'generic' }],
    ['a 200 outside the contract', { data: { ...loginBody(), access_token: '' } }, { ok: false, reason: 'generic' }],
    ['a 200 with a wrong token_type', { data: { ...loginBody(), token_type: 'basic' } }, { ok: false, reason: 'generic' }],
  ];

  it.each(failures)('%s maps to the right outcome and stores nothing', async (_label, reply, expected) => {
    fake.on('POST', '/auth/mobile/login', reply);

    const outcome = await performLogin('ana@example.com', PASSWORD);

    expect(outcome).toEqual(expected);
    expectNothingStored();
    expect(fake.callsTo('POST', '/auth/mobile/logout')).toHaveLength(0); // no refresh token was ever accepted
  });

  it('never carries the server detail in the outcome (AUTH-12)', async () => {
    fake.on('POST', '/auth/mobile/login', { status: 401, data: { detail: 'DETALHE-DO-SERVIDOR' } });

    const outcome = await performLogin('ana@example.com', PASSWORD);

    expect(JSON.stringify(outcome)).not.toContain('DETALHE');
  });
});

describe('a trainer account (AUTH-13, AUTH-14)', () => {
  it.each([
    ['admin', { ...student, admin: true }],
    ['super_admin', { ...student, super_admin: true }],
    ['both', { ...student, admin: true, super_admin: true }],
  ])('is refused (%s): nothing stored, the received refresh token revoked once', async (_label, user) => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody(user) });
    fake.on('POST', '/auth/mobile/logout', { status: 204 });

    const outcome = await performLogin('ana@example.com', PASSWORD);
    await flush();

    expect(outcome).toEqual({ ok: false, reason: 'trainer' });
    expectNothingStored();
    const logouts = fake.callsTo('POST', '/auth/mobile/logout');
    expect(logouts).toHaveLength(1);
    expect(logouts[0].json).toEqual({ refresh_token: 'refresh-received' });
  });

  it('resolves without waiting for the revoke to finish', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody({ ...student, admin: true }) });
    const revoke = jest.fn(() => new Promise<void>(() => undefined)); // never settles

    const outcome = await performLogin('ana@example.com', PASSWORD, { revoke });

    expect(outcome).toEqual({ ok: false, reason: 'trainer' });
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('refresh-received');
  });

  it.each([
    ['rejects', () => jest.fn().mockRejectedValue(new Error('segredo'))],
    [
      'throws',
      () =>
        jest.fn(() => {
          throw new Error('segredo');
        }),
    ],
  ])('ignores a revoke that %s', async (_label, makeRevoke) => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody({ ...student, super_admin: true }) });
    const revoke = makeRevoke();

    const outcome = await performLogin('ana@example.com', PASSWORD, { revoke });
    await flush();

    expect(outcome).toEqual({ ok: false, reason: 'trainer' });
    expect(revoke).toHaveBeenCalledTimes(1); // not retried by the catch-all path
    expectNothingStored();
  });
});

describe('the session cannot be stored (AUTH-49)', () => {
  it('resolves generic, erases the item, revokes the received token and stays anonymous', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody() });
    fake.on('POST', '/auth/mobile/logout', { status: 204 });
    failFakeSecureStore('set');

    const outcome = await performLogin('ana@example.com', PASSWORD);
    await flush();

    expect(outcome).toEqual({ ok: false, reason: 'generic' });
    expect(sessionManager.store.getState().status).toBe('anonymous');
    expect(sessionManager.getCurrent()).toBeNull();
    expect(peekFakeSecureStore(SESSION_KEY)).toBeUndefined();
    expect(fakeSecureStoreCalls('delete').length).toBeGreaterThan(0);
    const logouts = fake.callsTo('POST', '/auth/mobile/logout');
    expect(logouts).toHaveLength(1);
    expect(logouts[0].json).toEqual({ refresh_token: 'refresh-received' });
  });
});

describe('performLogin never rejects', () => {
  it('turns an unexpected error from login into generic without exposing its message', async () => {
    const login = jest.fn().mockRejectedValue(new Error('segredo'));

    const outcome = await performLogin('ana@example.com', PASSWORD, { login });

    expect(outcome).toEqual({ ok: false, reason: 'generic' });
    expect(JSON.stringify(outcome)).not.toContain('segredo');
  });

  it('turns an unexpected error from signIn into generic, hides it and revokes the received refresh token', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody() });
    const revoke = jest.fn();
    const sessionAccess = { signIn: jest.fn().mockRejectedValue(new Error('segredo')) };

    const outcome = await performLogin('ana@example.com', PASSWORD, { sessionManager: sessionAccess, revoke });

    expect(outcome).toEqual({ ok: false, reason: 'generic' });
    expect(JSON.stringify(outcome)).not.toContain('segredo');
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('refresh-received');
  });

  it('does not revoke when login itself threw (no token was received)', async () => {
    const revoke = jest.fn();

    await performLogin('ana@example.com', PASSWORD, { login: jest.fn().mockRejectedValue(new Error('segredo')), revoke });

    expect(revoke).not.toHaveBeenCalled();
  });
});

describe('LoginOutcome type', () => {
  it('imports LoginFailureReason from messages.ts instead of redeclaring it', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/auth/login-flow.ts'), 'utf8');
    expect(source).not.toMatch(/type\s+LoginFailureReason\s*=/);
    expect(source).toMatch(/import[^;]*LoginFailureReason[^;]*from\s+['"]@\/features\/auth\/messages['"]/);
  });
});
