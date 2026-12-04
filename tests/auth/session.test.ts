import { act, renderHook } from '@testing-library/react-native';

import { revokeRefreshToken, sessionManager, useSession } from '@/features/auth/session';
import { apiClient } from '@/services/api/client';
import * as authEndpoints from '@/services/endpoints/auth';
import { queryClient } from '@/services/query/query-client';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { resetFakeSecureStore } from '../support/fake-secure-store';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const tokens = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1' };

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
};

let fake: FakeAdapter;

async function signedIn() {
  await sessionManager.restore();
  await sessionManager.signIn(user, tokens);
}

beforeEach(() => {
  resetFakeSecureStore();
  queryClient.clear();
  // Fresh singleton state (the manager has no other reset on purpose).
  sessionManager.store.setState({ status: 'restoring', generation: 0, session: null, endReason: null }, true);
  fake = installFakeAdapter(apiClient);
});
afterEach(async () => {
  await flush();
  jest.restoreAllMocks();
  fake.uninstall();
});

describe('composition (AUTH-25)', () => {
  it('sends Authorization: Bearer on an apiClient call after importing the module and signing in (real interceptors)', async () => {
    await signedIn();
    fake.on('GET', '/diary/x', { data: {} });

    await apiClient.get('/diary/x');

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].headers.authorization).toBe('Bearer aaa.bbb.ccc');
  });
});

describe('interceptor wiring (AUTH-26, AUTH-58)', () => {
  it('refreshes through the real refresh endpoint on a token 401 and retries the request', async () => {
    await signedIn();
    fake.on('GET', '/diary/x', { status: 401, data: { detail: 'Token inválido ou expirado' } }, { data: { ok: true } });
    fake.on('POST', '/auth/mobile/refresh', {
      data: { access_token: 'n.n.n', refresh_token: 'rt-new', token_type: 'bearer' },
    });

    const response = await apiClient.get('/diary/x');

    expect(response.data).toEqual({ ok: true });
    expect(fake.callsTo('POST', '/auth/mobile/refresh')[0].json).toEqual({ refresh_token: 'refresh-1' });
    expect(fake.callsTo('GET', '/diary/x')[1].headers.authorization).toBe('Bearer n.n.n');
  });

  it('revokes through the real logout endpoint a refresh result that arrives after the session ended', async () => {
    await signedIn();
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    fake.on('GET', '/diary/x', { status: 401, data: { detail: 'Token inválido ou expirado' } });
    fake.on('POST', '/auth/mobile/refresh', {
      data: { access_token: 'n.n.n', refresh_token: 'rt-late', token_type: 'bearer' },
      wait: hold,
    });
    fake.on('POST', '/auth/mobile/logout', { status: 204 }, { status: 204 });

    const request = apiClient.get('/diary/x').catch((error: unknown) => error);
    await flush();
    sessionManager.end('user');
    release();
    await request;
    await flush();

    const bodies = fake.callsTo('POST', '/auth/mobile/logout').map((call) => call.json);
    expect(bodies).toEqual([{ refresh_token: 'refresh-1' }, { refresh_token: 'rt-late' }]);
  });
});

describe('revokeRefreshToken (AUTH-14, AUTH-37, AUTH-58)', () => {
  it('POSTs /auth/mobile/logout with the token, a 5 s timeout and no Authorization, and does not wait for the server', async () => {
    await signedIn(); // an active session must not leak its Bearer into the logout call
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    fake.on('POST', '/auth/mobile/logout', { status: 204, wait: hold });

    const returned = revokeRefreshToken('rt-to-revoke');
    await flush();

    expect(returned).toBeUndefined(); // nothing for the caller to await
    expect(fake.calls).toHaveLength(1);
    const call = fake.calls[0];
    expect(call.method).toBe('POST');
    expect(call.url).toBe('http://api.test/api/auth/mobile/logout');
    expect(call.json).toEqual({ refresh_token: 'rt-to-revoke' });
    expect(call.timeout).toBe(5000);
    expect(call.headers.authorization).toBeUndefined();
    release();
  });

  it.each([
    ['a server error', { status: 500 }],
    ['no connection', { networkError: true }],
    ['a timeout', { timeout: true }],
  ])('returns normally and sends the request when the server answers with %s', async (_label, reply) => {
    fake.on('POST', '/auth/mobile/logout', reply);

    expect(() => revokeRefreshToken('rt')).not.toThrow();
    await flush();

    expect(fake.callsTo('POST', '/auth/mobile/logout')).toHaveLength(1);
  });

  it('attaches a rejection handler to the logout promise, so a failure is never unhandled', async () => {
    const failing = Promise.reject(new Error('boom'));
    const then = jest.spyOn(failing, 'then'); // `.catch` goes through `then`
    jest.spyOn(authEndpoints, 'logout').mockReturnValue(failing);

    revokeRefreshToken('rt');
    await flush();

    expect(then).toHaveBeenCalledTimes(1);
    expect(then.mock.calls[0][1]).toEqual(expect.any(Function)); // an onRejected handler
  });
});

describe('ending the session (AUTH-36, AUTH-37)', () => {
  it("end('user') calls the server logout with the refresh token and clears the query cache", async () => {
    await signedIn();
    queryClient.setQueryData(['diary', 'today'], { exercises: [1] });
    fake.on('POST', '/auth/mobile/logout', { status: 204 });

    sessionManager.end('user');
    await flush();

    const logouts = fake.callsTo('POST', '/auth/mobile/logout');
    expect(logouts).toHaveLength(1);
    expect(logouts[0].json).toEqual({ refresh_token: 'refresh-1' });
    expect(logouts[0].timeout).toBe(5000);
    expect(logouts[0].headers.authorization).toBeUndefined();
    expect(queryClient.getQueryData(['diary', 'today'])).toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it("end('expired') clears the query cache and does not call the server logout", async () => {
    await signedIn();
    queryClient.setQueryData(['diary', 'today'], { exercises: [1] });

    sessionManager.end('expired');
    await flush();

    expect(fake.calls).toHaveLength(0);
    expect(queryClient.getQueryData(['diary', 'today'])).toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});

describe('useSession (AUTH-36)', () => {
  it('reflects state changes through the selector', async () => {
    const { result } = await renderHook(() => ({
      status: useSession((s) => s.status),
      name: useSession((s) => (s.status === 'authenticated' ? s.session.user.name : null)),
      reason: useSession((s) => s.endReason),
    }));
    expect(result.current).toEqual({ status: 'restoring', name: null, reason: null });

    await act(async () => {
      await sessionManager.restore();
    });
    expect(result.current.status).toBe('anonymous');

    await act(async () => {
      await sessionManager.signIn(user, tokens);
    });
    expect(result.current).toEqual({ status: 'authenticated', name: 'Ana Souza', reason: null });

    fake.on('POST', '/auth/mobile/logout', { status: 204 });
    await act(async () => {
      sessionManager.end('expired');
    });
    expect(result.current).toEqual({ status: 'anonymous', name: null, reason: 'expired' });
  });
});
