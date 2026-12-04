import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

import { installAuthInterceptors } from '@/services/api/auth-interceptors';
import { createSessionManager, type SessionEffects } from '@/services/session/session-manager';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { createMemorySessionStorage } from '../support/memory-session-storage';

const BASE = 'http://api.test/api';
const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const session = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1', user };
const tokensA = { accessToken: 'ddd.eee.fff', refreshToken: 'refresh-A' };

let client: AxiosInstance;
let fake: FakeAdapter;
/** Configs as they reach the adapter, after every request interceptor ran. */
let seen: InternalAxiosRequestConfig[];

function setup(stored: typeof session | null = null) {
  const storage = createMemorySessionStorage({ stored });
  const effects: SessionEffects = { revoke: jest.fn(), resetCache: jest.fn() };
  const manager = createSessionManager({ storage, effects });
  return { manager };
}

function install(manager: ReturnType<typeof setup>['manager'], session_ = manager) {
  installAuthInterceptors(client, {
    session: session_,
    baseUrl: BASE,
    refresh: jest.fn(),
    revoke: jest.fn(),
  });
}

beforeEach(() => {
  // eslint-disable-next-line import/no-named-as-default-member -- documented axios API (as in client.ts)
  client = axios.create({ baseURL: BASE });
  fake = installFakeAdapter(client);
  seen = [];
  const recording = client.defaults.adapter as (config: InternalAxiosRequestConfig) => Promise<never>;
  client.defaults.adapter = (config) => {
    seen.push(config);
    return recording(config);
  };
});

describe('Bearer and generation (AUTH-25, AUTH-50)', () => {
  it('sends the in-memory access token and stamps the current generation on a relative URL', async () => {
    const { manager } = setup();
    await manager.restore();
    await manager.signIn(user, tokensA); // generation 0 -> 1
    install(manager);
    fake.on('GET', '/diary/x', { data: {} });

    await client.get('/diary/x');

    expect(fake.calls[0].headers.authorization).toBe(`Bearer ${tokensA.accessToken}`);
    expect(manager.getCurrent()?.generation).toBe(1);
    expect(seen[0].sessionGeneration).toBe(1);
  });

  it('stamps generation 0 for a restored session (0 is a valid generation)', async () => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    fake.on('GET', '/diary/x', { data: {} });

    await client.get('/diary/x');

    expect(fake.calls[0].headers.authorization).toBe(`Bearer ${session.accessToken}`);
    expect(seen[0].sessionGeneration).toBe(0);
  });

  it('uses the token of the live session, not of the one present at install time', async () => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    manager.end('user');
    await manager.signIn(user, tokensA);
    fake.on('GET', '/diary/x', { data: {} });

    await client.get('/diary/x');

    expect(fake.calls[0].headers.authorization).toBe(`Bearer ${tokensA.accessToken}`);
    expect(seen[0].sessionGeneration).toBe(2);
  });

  it('sends no Authorization and no generation without a session', async () => {
    const { manager } = setup();
    await manager.restore();
    install(manager);
    fake.on('GET', '/diary/x', { data: {} });

    await client.get('/diary/x');

    expect(fake.calls[0].headers.authorization).toBeUndefined();
    expect(seen[0].sessionGeneration).toBeUndefined();
  });
});

describe('auth routes (AUTH-02, AUTH-25)', () => {
  it.each([
    ['login', '/auth/mobile/login'],
    ['refresh', '/auth/mobile/refresh'],
    ['logout', '/auth/mobile/logout'],
    ['login with a query string', '/auth/mobile/login?x=1'],
    ['refresh with a query string', '/auth/mobile/refresh?x=1'],
    ['logout with a query string', '/auth/mobile/logout?x=1'],
  ])('sends %s without Authorization and without generation even with an active session', async (_label, path) => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    fake.on('POST', path.split('?')[0], { status: 204 });

    await client.post(path, { refresh_token: 'rt' });

    expect(fake.calls[0].headers.authorization).toBeUndefined();
    expect(seen[0].sessionGeneration).toBeUndefined();
  });

  it('removes an Authorization set by the caller on those routes', async () => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    fake.on('POST', '/auth/mobile/login', { status: 204 });

    await client.post('/auth/mobile/login', {}, { headers: { Authorization: 'Bearer caller' } });

    expect(fake.calls[0].headers.authorization).toBeUndefined();
  });

  it('sends /auth/mobile/me with the Bearer', async () => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    fake.on('GET', '/auth/mobile/me', { data: {} });

    await client.get('/auth/mobile/me');

    expect(fake.calls[0].headers.authorization).toBe(`Bearer ${session.accessToken}`);
    expect(seen[0].sessionGeneration).toBe(0);
  });
});

describe('origin check (AUTH-52)', () => {
  it.each([
    ['another host', 'http://other.test/x'],
    ['a host that extends the API path', 'http://api.test/api.evil.com/x'],
    ['another port', 'http://api.test:9999/x'],
    ['another scheme', 'https://api.test/api/x'],
    ['a prefix without a separator', 'http://api.test/apix'],
  ])('sends no Authorization to %s and drops one set by the caller', async (_label, url) => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    fake.on('GET', url, { data: {} });

    await client.get(url, { headers: { Authorization: 'Bearer caller' } });

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].url).toBe(url);
    expect(fake.calls[0].headers.authorization).toBeUndefined();
    expect(seen[0].sessionGeneration).toBeUndefined();
  });

  it('sends no Authorization to another origin even without a caller header', async () => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    fake.on('GET', 'http://other.test/x', { data: {} });

    await client.get('http://other.test/x');

    expect(fake.calls[0].headers.authorization).toBeUndefined();
  });

  it.each([
    ['equal to the base URL', BASE],
    ['under the base URL', `${BASE}/diary/x`],
  ])('sends the Bearer to an absolute URL %s', async (_label, url) => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    fake.on('GET', url === BASE ? BASE : url.slice(BASE.length), { data: {} });

    await client.get(url);

    expect(fake.calls[0].headers.authorization).toBe(`Bearer ${session.accessToken}`);
    expect(seen[0].sessionGeneration).toBe(0);
  });
});

describe('google_id (AUTH-25)', () => {
  it('never adds google_id to params or URL, for any request, and keeps the caller params', async () => {
    const { manager } = setup(session);
    await manager.restore();
    install(manager);
    fake.on('GET', '/diary/x', { data: {} });
    fake.on('GET', '/auth/mobile/me', { data: {} });
    fake.on('POST', '/auth/mobile/login', { status: 204 });
    fake.on('GET', 'http://other.test/x', { data: {} });

    await client.get('/diary/x', { params: { page: 1 } });
    await client.get('/auth/mobile/me');
    await client.post('/auth/mobile/login', {});
    await client.get('http://other.test/x');

    expect(fake.calls).toHaveLength(4);
    for (const call of fake.calls) {
      expect(JSON.stringify(call.params ?? {})).not.toContain('google_id');
      expect(call.url).not.toContain('google_id');
    }
    expect(fake.calls[0].params).toEqual({ page: 1 });
    for (const config of seen) expect(client.getUri(config)).not.toContain('google_id');
  });
});

describe('installation', () => {
  it('is idempotent: installing twice leaves one set of interceptors (one session read per request)', async () => {
    const { manager } = setup(session);
    await manager.restore();
    const getCurrent = jest.fn(manager.getCurrent);
    const access = { ...manager, getCurrent };
    install(manager, access);
    install(manager, access);
    fake.on('GET', '/diary/x', { data: {} });

    await client.get('/diary/x');

    expect(getCurrent).toHaveBeenCalledTimes(1);
    expect(fake.calls[0].headers.authorization).toBe(`Bearer ${session.accessToken}`);
  });

  it('the second installation replaces the first (the earlier session access is no longer used)', async () => {
    const { manager } = setup(session);
    await manager.restore();
    const first = jest.fn(manager.getCurrent);
    const second = jest.fn(manager.getCurrent);
    install(manager, { ...manager, getCurrent: first });
    install(manager, { ...manager, getCurrent: second });
    fake.on('GET', '/diary/x', { data: {} });

    await client.get('/diary/x');

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
