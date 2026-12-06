import fs from 'fs';
import path from 'path';
import { inspect } from 'util';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { performLogin } from '@/features/auth/login-flow';
import { sessionManager } from '@/features/auth/session';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { getMe, login, logout, refreshTokens } from '@/services/endpoints/auth';
import { queryClient } from '@/services/query/query-client';

import { installFakeAdapter, type FakeAdapter, type RecordedCall } from '../support/fake-adapter';
import { fakeSecureStoreCalls, peekFakeSecureStore, resetFakeSecureStore } from '../support/fake-secure-store';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const SESSION_KEY = 'evofit.session.v1';
const PASSWORD = 'S3nha-Secreta!9';
const ACCESS_1 = 'acc1.pay1.sig1';
const REFRESH_1 = 'refresh-token-one';
const ACCESS_2 = 'acc2.pay2.sig2';
const REFRESH_2 = 'refresh-token-two';
const SECRETS = [PASSWORD, ACCESS_1, REFRESH_1, ACCESS_2, REFRESH_2];
const TOKEN_INVALID = { detail: 'Token inválido ou expirado' };

const student = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const trainer = { ...student, id: 8, admin: true };

const loginBody = (user = student, access = ACCESS_1, refresh = REFRESH_1) => ({
  access_token: access,
  refresh_token: refresh,
  token_type: 'bearer',
  expires_in: 900,
  user,
});

const LOG_METHODS = ['log', 'info', 'warn', 'error', 'debug'] as const;
let logged: string[];
let fake: FakeAdapter;
/** URL of every request exactly as it reaches the adapter (query string included, which `RecordedCall.url` drops). */
let rawUrls: string[];
const rejections: unknown[] = [];

const mentions = (text: string, secret: string) => text.includes(secret);
const leaked = (text: string, secrets: string[] = SECRETS) => secrets.filter((secret) => mentions(text, secret));

async function settle() {
  for (let i = 0; i < 4; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

/** Runs a call that must reject, keeps the error for the AppApiError sweep and returns it. */
async function rejected(call: Promise<unknown>): Promise<unknown> {
  try {
    await call;
  } catch (error) {
    rejections.push(error);
    return error;
  }
  throw new Error('expected the call to reject');
}

async function signInStudent() {
  fake.on('POST', '/auth/mobile/login', { data: loginBody() });
  expect(await performLogin(student.email, PASSWORD)).toEqual({ ok: true });
  await settle();
}

function expectNoSecretInLogs() {
  expect(leaked(logged.join('\n'))).toEqual([]);
}

beforeEach(async () => {
  resetFakeSecureStore();
  await AsyncStorage.clear();
  await resetAppForTest();
  await sessionManager.restore(); // empty storage: anonymous
  logged = [];
  rejections.length = 0;
  for (const method of LOG_METHODS) {
    jest.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(args.map((arg) => inspect(arg, { depth: 8 })).join(' '));
    });
  }
  fake = installFakeAdapter(apiClient);
  rawUrls = [];
  const recorded = fake.adapter;
  apiClient.defaults.adapter = (config) => {
    rawUrls.push(apiClient.getUri(config));
    return recorded(config);
  };
});

afterEach(async () => {
  await settle();
  fake.uninstall();
  jest.restoreAllMocks();
});

describe('console output carries no secret (AUTH-24)', () => {
  it('the capture itself notices a secret written to any console method (self-check)', () => {
    for (const method of LOG_METHODS) console[method](`token ${REFRESH_1}`);

    expect(logged).toHaveLength(LOG_METHODS.length);
    expect(leaked(logged.join('\n'))).toEqual([REFRESH_1]);
  });

  it('stays clean on a valid login', async () => {
    await signInStudent();

    expect(sessionManager.store.getState().status).toBe('authenticated');
    expectNoSecretInLogs();
  });

  it.each([
    ['401', { status: 401, data: { detail: 'Credenciais inválidas' } }, { ok: false, reason: 'invalid_credentials' }],
    ['429', { status: 429, headers: { 'retry-after': '30' } }, { ok: false, reason: 'rate_limited', retryAfter: 30 }],
    ['503', { status: 503 }, { ok: false, reason: 'unavailable' }],
    ['network error', { networkError: true }, { ok: false, reason: 'network' }],
  ])('stays clean on a login failed with %s', async (_label, reply, outcome) => {
    fake.on('POST', '/auth/mobile/login', reply);

    expect(await performLogin(student.email, PASSWORD)).toEqual(outcome);
    await settle();

    expectNoSecretInLogs();
  });

  it('stays clean when a trainer account is refused', async () => {
    fake.on('POST', '/auth/mobile/login', { data: loginBody(trainer) });
    fake.on('POST', '/auth/mobile/logout', { status: 204 });

    expect(await performLogin(trainer.email, PASSWORD)).toEqual({ ok: false, reason: 'trainer' });
    await settle();

    expectNoSecretInLogs();
  });

  it('stays clean through a refresh that succeeds', async () => {
    await signInStudent();
    fake.on('GET', '/diary/x', { status: 401, data: TOKEN_INVALID }, { data: { ok: true } });
    fake.on('POST', '/auth/mobile/refresh', { data: { access_token: ACCESS_2, refresh_token: REFRESH_2, user: student } });

    await apiClient.get('/diary/x');
    await settle();

    expect(sessionManager.getCurrent()?.session.refreshToken).toBe(REFRESH_2);
    expectNoSecretInLogs();
  });

  it('stays clean through a refresh rejected with 401', async () => {
    await signInStudent();
    fake.on('GET', '/diary/x', { status: 401, data: TOKEN_INVALID });
    fake.on('POST', '/auth/mobile/refresh', { status: 401, data: TOKEN_INVALID });

    await rejected(apiClient.get('/diary/x'));
    await settle();

    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'expired' });
    expectNoSecretInLogs();
  });

  it('stays clean through a refresh that fails (network, then an invalid body)', async () => {
    await signInStudent();
    fake.on('GET', '/diary/x', { status: 401, data: TOKEN_INVALID }, { status: 401, data: TOKEN_INVALID });
    fake.on('POST', '/auth/mobile/refresh', { networkError: true }, { data: { access_token: '', refresh_token: REFRESH_2 } });

    await rejected(apiClient.get('/diary/x'));
    await rejected(apiClient.get('/diary/x'));
    await settle();

    expect(sessionManager.store.getState().status).toBe('authenticated');
    expectNoSecretInLogs();
  });

  it('stays clean on /me (200, 5xx and an invalid body)', async () => {
    await signInStudent();
    fake.on('GET', '/auth/mobile/me', { data: student }, { status: 500 }, { data: { id: 'x' } });

    await getMe();
    await rejected(getMe());
    await rejected(getMe());
    await settle();

    expectNoSecretInLogs();
  });

  it('stays clean on logout while the server fails', async () => {
    await signInStudent();
    fake.on('POST', '/auth/mobile/logout', { status: 500 });

    sessionManager.end('user');
    await settle();

    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'user' });
    expect(fake.callsTo('POST', '/auth/mobile/logout')).toHaveLength(1);
    expectNoSecretInLogs();
  });
});

describe('storage and caches carry no password (AUTH-24, AUTH-23)', () => {
  async function runFullJourney() {
    await signInStudent();
    fake.on('GET', '/diary/x', { status: 401, data: TOKEN_INVALID }, { data: { ok: true } });
    fake.on('POST', '/auth/mobile/refresh', { data: { access_token: ACCESS_2, refresh_token: REFRESH_2, user: student } });
    await apiClient.get('/diary/x');
    await settle();
  }

  async function asyncStorageDump() {
    const keys = await AsyncStorage.getAllKeys();
    return JSON.stringify(await AsyncStorage.multiGet(keys));
  }

  function queryCacheDump() {
    const queries = queryClient.getQueryCache().getAll().map((q) => ({ key: q.queryKey, state: q.state }));
    const mutations = queryClient.getMutationCache().getAll().map((m) => ({ key: m.options.mutationKey, state: m.state }));
    return JSON.stringify({ queries, mutations });
  }

  it('keeps the password out of the secure store, AsyncStorage, query caches and the manager state', async () => {
    await runFullJourney();

    const item = peekFakeSecureStore(SESSION_KEY) ?? '';
    expect(JSON.parse(item)).toMatchObject({ accessToken: ACCESS_2, refreshToken: REFRESH_2 }); // the item is the live session
    expect(mentions(item, PASSWORD)).toBe(false);
    expect(mentions(await asyncStorageDump(), PASSWORD)).toBe(false);
    expect(mentions(queryCacheDump(), PASSWORD)).toBe(false);
    expect(mentions(JSON.stringify(sessionManager.store.getState()), PASSWORD)).toBe(false);
    expect(mentions(JSON.stringify(fakeSecureStoreCalls()), PASSWORD)).toBe(false);
  });

  it('keeps the tokens in one single secure store item and nowhere else', async () => {
    await runFullJourney();

    const writtenKeys = new Set(fakeSecureStoreCalls('set').map((call) => call.key));
    expect([...writtenKeys]).toEqual([SESSION_KEY]);
    expect(mentions(peekFakeSecureStore(SESSION_KEY) ?? '', ACCESS_2)).toBe(true);
    expect(leaked(await asyncStorageDump())).toEqual([]);
    expect(leaked(queryCacheDump())).toEqual([]);
    // in memory the manager holds the live pair only (the rotated-away pair is gone)
    const inMemory = JSON.stringify(sessionManager.store.getState());
    expect(leaked(inMemory, [ACCESS_2, REFRESH_2])).toEqual([ACCESS_2, REFRESH_2]);
    expect(leaked(inMemory, [ACCESS_1, REFRESH_1, PASSWORD])).toEqual([]);
  });

  it('leaves no secret behind after logout either', async () => {
    await runFullJourney();
    fake.on('POST', '/auth/mobile/logout', { status: 204 });

    sessionManager.end('user');
    await settle();

    expect(peekFakeSecureStore(SESSION_KEY)).toBeFalsy();
    expect(leaked(await asyncStorageDump())).toEqual([]);
    expect(leaked(queryCacheDump())).toEqual([]);
    expect(leaked(JSON.stringify(sessionManager.store.getState()))).toEqual([]);
  });

  it('the scan itself would notice a secret planted in a cache (self-check)', async () => {
    queryClient.setQueryData(['planted'], { leak: PASSWORD });
    await AsyncStorage.setItem('planted', REFRESH_1);

    expect(leaked(queryCacheDump())).toEqual([PASSWORD]);
    expect(leaked(await asyncStorageDump())).toEqual([REFRESH_1]);
  });
});

describe('requests carry secrets only where the contract puts them (AUTH-24, AUTH-25)', () => {
  const where = (call: RecordedCall, secret: string): string[] => {
    const places: string[] = [];
    const { authorization, ...otherHeaders } = call.headers;
    if (mentions(call.url, secret)) places.push('url');
    if (mentions(JSON.stringify(call.params ?? null), secret)) places.push('params');
    if (mentions(JSON.stringify(otherHeaders), secret)) places.push('headers');
    if (authorization !== undefined && mentions(authorization, secret)) places.push('authorization');
    if (typeof call.data === 'string' && mentions(call.data, secret)) places.push('body');
    return places;
  };

  it('puts the password only in the login body, the access token only in Authorization and the refresh token only in refresh/logout bodies', async () => {
    await signInStudent();
    fake.on('GET', '/diary/x', { status: 401, data: TOKEN_INVALID }, { data: { ok: true } });
    fake.on('POST', '/auth/mobile/refresh', { data: { access_token: ACCESS_2, refresh_token: REFRESH_2, user: student } });
    fake.on('GET', '/auth/mobile/me', { data: student });
    fake.on('POST', '/auth/mobile/logout', { status: 500 });
    await apiClient.get('/diary/x');
    await getMe();
    sessionManager.end('user');
    await settle();

    const urls = fake.calls.map((call) => `${call.method} ${call.url.replace('http://api.test/api', '')}`);
    expect(urls).toEqual([
      'POST /auth/mobile/login',
      'GET /diary/x',
      'POST /auth/mobile/refresh',
      'GET /diary/x',
      'GET /auth/mobile/me',
      'POST /auth/mobile/logout',
    ]);

    for (const call of fake.calls) {
      const route = call.url.replace('http://api.test/api', '');
      const isRefreshOrLogout = route === '/auth/mobile/refresh' || route === '/auth/mobile/logout';
      expect(where(call, PASSWORD)).toEqual(route === '/auth/mobile/login' ? ['body'] : []);
      for (const refresh of [REFRESH_1, REFRESH_2]) {
        const places = where(call, refresh);
        expect(places).toEqual(isRefreshOrLogout && call.json && (call.json as { refresh_token?: string }).refresh_token === refresh ? ['body'] : []);
      }
      for (const access of [ACCESS_1, ACCESS_2]) {
        for (const place of where(call, access)) expect(place).toBe('authorization');
      }
      expect(JSON.stringify(call.params ?? null)).not.toContain('google_id');
    }
    // the final URL of every request (query string included) has no secret and no query at all
    expect(rawUrls).toHaveLength(fake.calls.length);
    expect(leaked(rawUrls.join('\n'))).toEqual([]);
    expect(rawUrls.filter((url) => url.includes('?') || url.includes('google_id'))).toEqual([]);
    // the rotated pair is the one the retried request and the logout used
    expect(fake.callsTo('GET', '/diary/x').map((call) => call.headers.authorization)).toEqual([`Bearer ${ACCESS_1}`, `Bearer ${ACCESS_2}`]);
    expect(fake.callsTo('POST', '/auth/mobile/refresh')[0].json).toEqual({ refresh_token: REFRESH_1 });
    expect(fake.callsTo('POST', '/auth/mobile/logout')[0].json).toEqual({ refresh_token: REFRESH_2 });
  });
});

describe('errors that leave the HTTP layer (AUTH-51)', () => {
  it('are all AppApiError without config, request, response or headers, and without secrets', async () => {
    fake.on('POST', '/auth/mobile/login', { status: 401 }, { status: 429, headers: { 'retry-after': '12' } }, { status: 503 }, { networkError: true }, { timeout: true });
    for (let i = 0; i < 5; i += 1) await rejected(login(student.email, PASSWORD));

    await signInStudent();
    fake.on('GET', '/diary/x', { status: 500 }, { status: 401, data: TOKEN_INVALID });
    fake.on('GET', '/auth/mobile/me', { data: { not: 'a user' } });
    fake.on('POST', '/auth/mobile/refresh', { status: 401, data: TOKEN_INVALID }, { networkError: true });
    fake.on('POST', '/auth/mobile/logout', { status: 500 });
    await rejected(apiClient.get('/diary/x')); // plain 500
    await rejected(apiClient.get('/diary/x')); // 401 -> refresh 401 -> session ends
    await rejected(getMe()); // anonymous now, and an invalid body
    await rejected(refreshTokens(REFRESH_1));
    await rejected(logout(REFRESH_1));
    await settle();

    expect(rejections.length).toBeGreaterThanOrEqual(10);
    for (const error of rejections) {
      expect(error).toBeInstanceOf(AppApiError);
      const names = Object.getOwnPropertyNames(error);
      for (const forbidden of ['config', 'request', 'response', 'headers', 'cause']) expect(names).not.toContain(forbidden);
      expect(names.filter((name) => !['stack', 'message', 'kind', 'status', 'retryAfter'].includes(name))).toEqual([]);
      const printed = `${JSON.stringify(error)} ${(error as Error).message} ${(error as Error).stack ?? ''} ${inspect(error, { depth: 8 })}`;
      expect(leaked(printed)).toEqual([]);
    }
  });
});

describe('static scan of the auth code', () => {
  const SRC = path.resolve(__dirname, '../../src');

  function listSource(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listSource(full);
      return /\.tsx?$/.test(entry.name) ? [full] : [];
    });
  }

  const files = listSource(SRC).map((file) => ({
    rel: path.relative(SRC, file).split(path.sep).join('/'),
    text: fs.readFileSync(file, 'utf8'),
  }));
  /** Code without comments: a comment that names a hook is documentation, not a use. */
  const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const inDir = (dir: string) => files.filter((file) => file.rel.startsWith(`${dir}/`));
  const named = (rel: string) => files.filter((file) => file.rel === rel);

  /** Module specifiers a file imports, requires or dynamically imports. */
  function specifiers(file: { text: string }): string[] {
    return [...code(file.text).matchAll(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
  }
  /** Path of the target inside `src` (`@/x` and relative specifiers), or null for a package. */
  function target(file: { rel: string }, specifier: string): string | null {
    if (specifier.startsWith('@/')) return specifier.slice(2);
    if (specifier.startsWith('.')) return path.posix.normalize(path.posix.join(path.posix.dirname(file.rel), specifier));
    return null;
  }
  const reachesApi = (file: { rel: string }, specifier: string) => /^services\/api(\/|$)/.test(target(file, specifier) ?? '');

  it('finds the files it is supposed to scan (the scan is not vacuous)', () => {
    expect(inDir('services/session').length).toBeGreaterThan(3);
    expect(inDir('services/api').length).toBeGreaterThan(2);
    expect(named('services/endpoints/auth.ts')).toHaveLength(1);
    expect(inDir('features/auth').length).toBeGreaterThan(7); // the placeholder home moved to features/home
    expect(inDir('app').length).toBeGreaterThan(3);
  });

  it('has no console call in services/session, services/api, endpoints/auth.ts and features/auth', () => {
    const scanned = [...inDir('services/session'), ...inDir('services/api'), ...named('services/endpoints/auth.ts'), ...inDir('features/auth')];

    expect(scanned.filter((file) => file.text.includes('console.')).map((file) => file.rel)).toEqual([]);
  });

  it('(a) never references useMutation or useQuery in features/auth (AD-002)', () => {
    const offenders = inDir('features/auth').filter((file) => /\buse(Mutation|Query)\b/.test(code(file.text)));

    expect(offenders.map((file) => file.rel)).toEqual([]);
  });

  it('(b) keeps axios inside services/api and services/endpoints, and the HTTP client away from screens and features (AD-003)', () => {
    const outside = files.filter((file) => !file.rel.startsWith('services/api/') && !file.rel.startsWith('services/endpoints/'));
    const axiosUsers = outside.filter(
      (file) => specifiers(file).some((spec) => spec === 'axios' || spec.startsWith('axios/')) || /\b(AxiosError|isAxiosError)\b/.test(code(file.text)),
    );
    expect(axiosUsers.map((file) => file.rel)).toEqual([]);

    // features, app and components may import only `AppApiError` (the one thing that leaves services/api, AD-003);
    // the composition root `features/auth/session.ts` also installs the interceptors on the client
    const consumers = files.filter((file) => /^(features|app|components)\//.test(file.rel));
    const offenders = consumers.flatMap((file) =>
      specifiers(file)
        .filter((spec) => reachesApi(file, spec))
        .filter((spec) => target(file, spec) !== 'services/api/errors')
        .filter((spec) => file.rel !== 'features/auth/session.ts' || !['services/api/client', 'services/api/auth-interceptors'].includes(target(file, spec) ?? ''))
        .map((spec) => `${file.rel} -> ${spec}`),
    );
    expect(offenders).toEqual([]);
  });

  it('(c) never mentions google_id (AUTH-25)', () => {
    expect(files.filter((file) => file.text.includes('google_id')).map((file) => file.rel)).toEqual([]);
  });

  it('(d) keeps services/session from importing services/api (effects are injected)', () => {
    const offenders = inDir('services/session').flatMap((file) =>
      specifiers(file)
        .filter((spec) => reachesApi(file, spec))
        .map((spec) => `${file.rel} -> ${spec}`),
    );

    expect(offenders).toEqual([]);
  });
});
