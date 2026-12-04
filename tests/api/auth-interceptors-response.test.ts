import axios, { AxiosError, type AxiosInstance } from 'axios';

import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { AppApiError } from '@/services/api/errors';
import { createSessionManager, type SessionEffects } from '@/services/session/session-manager';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { createMemorySessionStorage } from '../support/memory-session-storage';

const BASE = 'http://api.test/api';
const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const session = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1', user };
const SECRET_DETAIL = 'detalhe-secreto-do-servidor';
const PASSWORD = 'senha-super-secreta';

let client: AxiosInstance;
let fake: FakeAdapter;
let manager: ReturnType<typeof createSessionManager>;
let effects: SessionEffects;
let refresh: jest.Mock;

beforeEach(async () => {
  // eslint-disable-next-line import/no-named-as-default-member -- documented axios API (as in client.ts)
  client = axios.create({ baseURL: BASE });
  fake = installFakeAdapter(client);
  effects = { revoke: jest.fn(), resetCache: jest.fn() };
  manager = createSessionManager({ storage: createMemorySessionStorage({ stored: session }), effects });
  await manager.restore();
  refresh = jest.fn();
  installAuthInterceptors(client, { session: manager, baseUrl: BASE, refresh, revoke: jest.fn() });
});

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected rejection');
}

function expectSessionUntouched() {
  expect(manager.store.getState()).toMatchObject({ status: 'authenticated', generation: 0, session, endReason: null });
  expect(effects.resetCache).not.toHaveBeenCalled();
  expect(effects.revoke).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
}

describe('error normalization (AUTH-12, AUTH-51)', () => {
  it.each([
    ['a network error', { networkError: true }, { kind: 'network' }],
    ['a timeout', { timeout: true }, { kind: 'network' }],
    ['a 500', { status: 500 }, { kind: 'http', status: 500 }],
    ['a 503', { status: 503 }, { kind: 'http', status: 503 }],
    ['a 422', { status: 422, data: { detail: [{ msg: SECRET_DETAIL }] } }, { kind: 'http', status: 422 }],
    ['a 429 with Retry-After', { status: 429, headers: { 'Retry-After': '17' } }, { kind: 'http', status: 429, retryAfter: 17 }],
    ['a 429 without Retry-After', { status: 429 }, { kind: 'http', status: 429, retryAfter: 60 }],
  ])('delivers %s as an AppApiError, never as an AxiosError', async (_label, reply, expected) => {
    fake.on('GET', '/diary/x', reply);

    const error = await rejection(client.get('/diary/x'));

    expect(error).toBeInstanceOf(AppApiError);
    expect(error).not.toBeInstanceOf(AxiosError);
    expect(error).toMatchObject(expected);
    expect(fake.calls).toHaveLength(1);
  });

  it('delivers no body, Authorization header or server detail in any property of the error', async () => {
    fake.on('POST', '/diary/x', { status: 500, data: { detail: SECRET_DETAIL } });

    const error = (await rejection(client.post('/diary/x', { password: PASSWORD }))) as AppApiError;

    // the request really carried both secrets
    expect(fake.calls[0].headers.authorization).toBe(`Bearer ${session.accessToken}`);
    expect(fake.calls[0].data).toContain(PASSWORD);

    const everything = [
      JSON.stringify(error),
      String(error),
      error.message,
      error.stack ?? '',
      JSON.stringify(Object.getOwnPropertyNames(error).map((name) => [name, (error as unknown as Record<string, unknown>)[name]])),
    ].join('\n');
    for (const secret of [PASSWORD, session.accessToken, SECRET_DETAIL, 'Authorization']) {
      expect(everything).not.toContain(secret);
    }
    expect(Object.keys(error).sort()).toEqual(['kind', 'status']);
    expect((error as { cause?: unknown }).cause).toBeUndefined();
  });
});

describe('401 that is not a token rejection (AUTH-53)', () => {
  it.each([
    ['a business detail', { detail: 'Senha atual incorreta' }],
    ['no detail', undefined],
    ['a detail differing in case', { detail: 'token inválido ou expirado' }],
  ])('delivers a 401 with %s as a plain http error: no refresh, no retry, session kept', async (_label, data) => {
    fake.on('POST', '/diary/x', { status: 401, data });

    const error = await rejection(client.post('/diary/x', { a: 1 }));

    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'http', status: 401 });
    expect(fake.calls).toHaveLength(1);
    expect(fake.callsTo('POST', '/auth/mobile/refresh')).toHaveLength(0);
    expectSessionUntouched();
  });

  it.each([
    ['login', '/auth/mobile/login'],
    ['refresh', '/auth/mobile/refresh'],
    ['logout', '/auth/mobile/logout'],
  ])('delivers the token-invalid 401 of %s (no generation stamped) as http 401, without refresh or end', async (_label, path) => {
    fake.on('POST', path, { status: 401, data: { detail: 'Token inválido ou expirado' } });

    const error = await rejection(client.post(path, { refresh_token: 'rt' }));

    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'http', status: 401 });
    expect(fake.calls).toHaveLength(1);
    expectSessionUntouched();
  });
});
