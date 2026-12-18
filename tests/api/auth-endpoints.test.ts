import { REQUEST_TIMEOUT_MS, apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { getMe, login, logout, refreshTokens, requestPasswordReset } from '@/services/endpoints/auth';

import { FAKE_ADAPTER_LIMIT_MESSAGE, installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';

const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const loginBody = {
  access_token: 'aaa.bbb.ccc',
  refresh_token: 'refresh-opaque',
  token_type: 'bearer',
  expires_in: 900,
  user,
};

let fake: FakeAdapter;
beforeEach(() => {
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

describe('login (AUTH-02, AUTH-11)', () => {
  it('POSTs exactly {email, password} as received, without google_id, and returns the validated body', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody });
    const result = await login('  Ana@Example.com ', ' pw with spaces ');

    expect(fake.calls).toHaveLength(1);
    const call = fake.calls[0];
    expect(call.method).toBe('POST');
    expect(call.url).toBe('http://api.test/api/auth/mobile/login');
    expect(call.json).toEqual({ email: '  Ana@Example.com ', password: ' pw with spaces ' });
    expect(Object.keys(call.json as object)).toHaveLength(2);
    expect(call.url).not.toContain('google_id');
    expect(call.params).toBeUndefined();
    expect(result.access_token).toBe('aaa.bbb.ccc');
    expect(result.user).toEqual(user);
  });

  it('uses the default request timeout', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody });
    await login('a@b.com', 'x');
    expect(REQUEST_TIMEOUT_MS).toBe(15000);
    expect(fake.calls[0].timeout).toBe(REQUEST_TIMEOUT_MS);
  });

  it.each([
    ['an empty token', { ...loginBody, access_token: '' }],
    ['a wrong token_type', { ...loginBody, token_type: 'basic' }],
    ['a malformed user', { ...loginBody, user: { ...user, admin: 'no' } }],
  ])('rejects a 200 body with %s as invalid_response without exposing it', async (_label, body) => {
    fake.on('POST', '/auth/mobile/login', { data: body });
    const error = await rejection(login('a@b.com', 'x'));
    expect(error).toBeInstanceOf(AppApiError);
    expect(error).toMatchObject({ kind: 'invalid_response' });
    expect(JSON.stringify(error) + (error as Error).message + (error as Error).stack).not.toContain('refresh-opaque');
  });
});

describe('refreshTokens (AUTH-26)', () => {
  it('POSTs {refresh_token} with the default timeout', async () => {
    fake.on('POST', '/auth/mobile/refresh', { data: loginBody });
    await refreshTokens('rt-1');
    const call = fake.calls[0];
    expect(call.method).toBe('POST');
    expect(call.url).toBe('http://api.test/api/auth/mobile/refresh');
    expect(call.json).toEqual({ refresh_token: 'rt-1' });
    expect(call.timeout).toBe(REQUEST_TIMEOUT_MS);
  });

  it('returns the tokens and the user when valid', async () => {
    fake.on('POST', '/auth/mobile/refresh', { data: loginBody });
    const result = await refreshTokens('rt-1');
    expect(result.access_token).toBe('aaa.bbb.ccc');
    expect(result.refresh_token).toBe('refresh-opaque');
    expect(result.user).toEqual(user);
  });

  it('returns user undefined when the user is malformed', async () => {
    fake.on('POST', '/auth/mobile/refresh', { data: { ...loginBody, user: { id: 'x' } } });
    const result = await refreshTokens('rt-1');
    expect(result.user).toBeUndefined();
    expect(result.refresh_token).toBe('refresh-opaque');
  });

  it('returns user undefined when the user is absent', async () => {
    const { user: _user, ...withoutUser } = loginBody;
    fake.on('POST', '/auth/mobile/refresh', { data: withoutUser });
    expect((await refreshTokens('rt-1')).user).toBeUndefined();
  });

  it.each([
    ['without access_token', { refresh_token: 'refresh-opaque' }],
    ['with an empty refresh_token', { access_token: 'aaa.bbb.ccc', refresh_token: '' }],
  ])('rejects a 200 body %s as invalid_response', async (_label, body) => {
    fake.on('POST', '/auth/mobile/refresh', { data: body });
    await expect(refreshTokens('rt-1')).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});

describe('logout (AUTH-37)', () => {
  it('POSTs {refresh_token} with a 5000 ms timeout', async () => {
    fake.on('POST', '/auth/mobile/logout', { status: 204 });
    await logout('rt-1');
    const call = fake.calls[0];
    expect(call.method).toBe('POST');
    expect(call.url).toBe('http://api.test/api/auth/mobile/logout');
    expect(call.json).toEqual({ refresh_token: 'rt-1' });
    expect(call.timeout).toBe(5000);
  });
});

describe('getMe (AUTH-20)', () => {
  it('GETs /auth/mobile/me forwarding the signal, with the default timeout', async () => {
    fake.on('GET', '/auth/mobile/me', { data: user });
    const controller = new AbortController();
    const result = await getMe(controller.signal);
    const call = fake.calls[0];
    expect(call.method).toBe('GET');
    expect(call.url).toBe('http://api.test/api/auth/mobile/me');
    expect(call.signal).toBe(controller.signal);
    expect(call.timeout).toBe(REQUEST_TIMEOUT_MS);
    expect(result).toEqual(user);
  });

  it('accepts a null name', async () => {
    fake.on('GET', '/auth/mobile/me', { data: { ...user, name: null } });
    expect((await getMe()).name).toBeNull();
  });

  it.each([
    ['a numeric name', { ...user, name: 5 }],
    ['a missing name', { id: 7, email: 'a@b.com', admin: false, super_admin: false }],
  ])('rejects a 200 with %s as invalid_response', async (_label, body) => {
    fake.on('GET', '/auth/mobile/me', { data: body });
    await expect(getMe()).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});

describe('no google_id (AUTH-25)', () => {
  it('is never sent by any auth endpoint, in the URL or in params', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody });
    fake.on('POST', '/auth/mobile/refresh', { data: loginBody });
    fake.on('POST', '/auth/mobile/logout', { status: 204 });
    fake.on('GET', '/auth/mobile/me', { data: user });
    await login('a@b.com', 'x');
    await refreshTokens('rt');
    await logout('rt');
    await getMe();
    expect(fake.calls).toHaveLength(4);
    for (const call of fake.calls) {
      expect(call.url).not.toContain('google_id');
      expect(call.params).toBeUndefined();
    }
  });
});

describe('fake adapter', () => {
  it('records method, full URL, headers, body and timeout, and answers by route in order', async () => {
    fake.on('POST', '/x', { data: { n: 1 } }, { data: { n: 2 } });
    const first = await apiClient.post('/x', { a: 1 }, { headers: { 'X-Test': 'yes' }, timeout: 123 });
    const second = await apiClient.post('/x', { a: 2 });
    expect([first.data, second.data]).toEqual([{ n: 1 }, { n: 2 }]);
    expect(fake.calls[0]).toMatchObject({
      method: 'POST',
      url: 'http://api.test/api/x',
      json: { a: 1 },
      timeout: 123,
    });
    expect(fake.calls[0].headers['x-test']).toBe('yes');
    expect(fake.callsTo('POST', '/x')).toHaveLength(2);
  });

  it('rejects non-2xx replies with an AxiosError that carries the response', async () => {
    fake.on('GET', '/y', { status: 429, headers: { 'Retry-After': '30' }, data: { detail: 'slow' } });
    await expect(apiClient.get('/y')).rejects.toMatchObject({
      response: { status: 429, data: { detail: 'slow' } },
    });
  });

  it('simulates a network error and a timeout', async () => {
    fake.on('GET', '/z', { networkError: true }, { timeout: true });
    await expect(apiClient.get('/z')).rejects.toMatchObject({ code: 'ERR_NETWORK' });
    await expect(apiClient.get('/z')).rejects.toMatchObject({ code: 'ECONNABORTED' });
  });

  it('delays a reply until the clock advances', async () => {
    jest.useFakeTimers();
    try {
      fake.on('GET', '/slow', { delayMs: 500, data: 'late' });
      let settled = false;
      const pending = apiClient.get('/slow').then((response) => {
        settled = true;
        return response;
      });
      await jest.advanceTimersByTimeAsync(499);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      expect((await pending).data).toBe('late');
    } finally {
      jest.useRealTimers();
    }
  });

  it('fails fast with the fixed message when a loop exceeds the call limit', async () => {
    fake.uninstall();
    fake = installFakeAdapter(apiClient, { maxCalls: 3 });
    fake.on('GET', '/loop', ...Array.from({ length: 10 }, () => ({ data: 'ok' })));
    let completed = 0;
    let failure: unknown;
    for (let i = 0; i < 100 && !failure; i += 1) {
      try {
        await apiClient.get('/loop');
        completed += 1;
      } catch (error) {
        failure = error;
      }
    }
    expect(completed).toBe(3);
    expect((failure as Error).message).toBe(FAKE_ADAPTER_LIMIT_MESSAGE);
  });

  it('fails with the same message when the route has no programmed reply or the queue is empty', async () => {
    await expect(apiClient.get('/unprogrammed')).rejects.toThrow(FAKE_ADAPTER_LIMIT_MESSAGE);
    fake.on('GET', '/once', { data: 1 });
    await apiClient.get('/once');
    await expect(apiClient.get('/once')).rejects.toThrow('fake adapter: limite de chamadas excedido');
  });
});

describe('requestPasswordReset (PWRESET-04, 07)', () => {
  it('POSTs only the e-mail to the open route and sends no Authorization header', async () => {
    fake.on('POST', '/auth/forgot-password', { data: { message: 'Se houver uma conta...' } });
    await expect(requestPasswordReset('ana@example.com')).resolves.toBeUndefined();

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].url).toBe('http://api.test/api/auth/forgot-password');
    expect(fake.calls[0].json).toEqual({ email: 'ana@example.com' });
    expect(fake.calls[0].headers).not.toHaveProperty('authorization');
  });

  it('rejects when the server refuses, so the caller shows its own fixed text (AppApiError is made by the interceptors, AD-003)', async () => {
    fake.on('POST', '/auth/forgot-password', { status: 429, headers: { 'retry-after': '45' } });
    await expect(requestPasswordReset('ana@example.com')).rejects.toBeDefined();
  });
});
