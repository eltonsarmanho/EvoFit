import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { messages } from '@/features/auth/messages';
import { sessionManager } from '@/features/auth/session';
import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { queryClient } from '@/services/query/query-client';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { fakeSecureStoreCalls, peekFakeSecureStore, resetFakeSecureStore, setItemAsync } from '../support/fake-secure-store';
import { APP_DIR } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';

// The real root layout is mounted: the splash module is replaced, the SecureStore is the in-memory
// fake and AsyncStorage is the global jest mock (tests/setup-async-storage.js).
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hide: jest.fn(),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const SESSION_KEY = 'evofit.session.v1';
const FIRST_RUN_KEY = 'evofit.first-run.v1';
const ME = '/auth/mobile/me';
const LOGIN = '/auth/mobile/login';
const REFRESH = '/auth/mobile/refresh';
const LOGOUT = '/auth/mobile/logout';
const TOKEN_INVALID = { detail: 'Token inválido ou expirado' };

const PASSWORD = 'minha-senha-123';
const ACCESS_1 = 'aaa.bbb.ccc';
const REFRESH_1 = 'refresh-token-one';
const ACCESS_2 = 'ddd.eee.fff';
const REFRESH_2 = 'refresh-token-two';

const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const trainer = { ...user, id: 8, admin: true };
const stored = { accessToken: ACCESS_1, refreshToken: REFRESH_1, user };
const loginReply = (account = user, refresh = REFRESH_1) => ({
  data: { access_token: ACCESS_1, refresh_token: refresh, token_type: 'bearer', expires_in: 900, user: account },
});

let fake: FakeAdapter;

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

async function seedStoredSession() {
  await setItemAsync(SESSION_KEY, JSON.stringify(stored));
}

/** Renders the REAL src/app tree, root layout included (renderRouter turns on jest fake timers). */
let view: Awaited<ReturnType<typeof renderRouter>>;
async function renderApp(initialUrl = '/') {
  view = await renderRouter(APP_DIR, { initialUrl });
  return view;
}

async function settled() {
  await act(async () => {
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
  });
}

const loginFormVisible = () => screen.queryByLabelText('E-mail') !== null;
const homeVisible = () => screen.queryByText(/^Olá/) !== null;
const showsText = (text: string) => screen.queryByText(text) !== null;

async function fillAndSubmit(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email);
  await fireEvent.changeText(screen.getByLabelText('Senha'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await settled();
}

/** Stored session, successful /me: the home is on screen. */
async function openHomeSignedIn() {
  await seedStoredSession();
  fake.on('GET', ME, { data: user });
  const view = await renderApp('/');
  await waitFor(() => expect(homeVisible()).toBe(true));
  await settled();
  return view;
}

/** A Bearer request that gets a 401 "token inválido" and whose refresh is also a 401: the session ends as expired. */
async function expireSession() {
  fake.on('GET', '/diary/x', { status: 401, data: TOKEN_INVALID });
  fake.on('POST', REFRESH, { status: 401, data: TOKEN_INVALID });
  await act(async () => {
    await apiClient.get('/diary/x').catch(() => undefined);
  });
}

beforeEach(async () => {
  resetFakeSecureStore();
  await AsyncStorage.clear();
  await AsyncStorage.setItem(FIRST_RUN_KEY, '1'); // not the first launch: the seeded session must survive the bootstrap
  await resetAppForTest();
  fake = installFakeAdapter(apiClient);
});
afterEach(async () => {
  await settled();
  jest.restoreAllMocks();
  fake.uninstall();
});

describe('restart offline (Success Criterion 1; AUTH-16, AUTH-22)', () => {
  it('signs in, restarts the app with /me failing by network and stays on the home', async () => {
    fake.on('POST', LOGIN, loginReply());
    const first = await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));
    await fillAndSubmit(user.email, PASSWORD);
    await waitFor(() => expect(homeVisible()).toBe(true));
    expect(JSON.parse(peekFakeSecureStore(SESSION_KEY) ?? 'null')).toMatchObject({ refreshToken: REFRESH_1 });

    await first.unmount();
    await resetAppForTest(); // a new launch: manager restoring again, same SecureStore
    expect(sessionManager.store.getState().status).toBe('restoring');
    fake.on('GET', ME, { networkError: true });
    await renderApp('/');
    await waitFor(() => expect(homeVisible()).toBe(true));
    await settled();

    expect(screen).toHavePathname('/');
    expect(screen.getByText('Olá, Ana!')).toBeTruthy();
    expect(loginFormVisible()).toBe(false);
    expect(fake.callsTo('GET', ME)).toHaveLength(1);
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });
});

describe('token renewal on the real app (AUTH-29, AUTH-30)', () => {
  it('two simultaneous 401 invalid-token requests trigger a single renewal and both finish', async () => {
    await openHomeSignedIn();
    const gate = deferred();
    fake.on('GET', '/diary/x', { status: 401, data: TOKEN_INVALID }, { data: { from: 'x' } });
    fake.on('GET', '/diary/y', { status: 401, data: TOKEN_INVALID }, { data: { from: 'y' } });
    fake.on('POST', REFRESH, { data: { access_token: ACCESS_2, refresh_token: REFRESH_2 }, wait: gate.promise });

    let results: unknown[] = [];
    await act(async () => {
      const pending = Promise.all([apiClient.get('/diary/x'), apiClient.get('/diary/y')]);
      for (let i = 0; i < 20; i += 1) await Promise.resolve(); // both 401 are in before the renewal answers
      gate.resolve();
      results = (await pending).map((response) => response.data);
    });

    expect(results).toEqual([{ from: 'x' }, { from: 'y' }]);
    expect(fake.callsTo('POST', REFRESH)).toHaveLength(1);
    expect(fake.callsTo('GET', '/diary/x').map((call) => call.headers.authorization)).toEqual([`Bearer ${ACCESS_1}`, `Bearer ${ACCESS_2}`]);
    expect(fake.callsTo('GET', '/diary/y').map((call) => call.headers.authorization)).toEqual([`Bearer ${ACCESS_1}`, `Bearer ${ACCESS_2}`]);
    expect(homeVisible()).toBe(true);
    await waitFor(() => expect(JSON.parse(peekFakeSecureStore(SESSION_KEY) ?? 'null')).toMatchObject({ refreshToken: REFRESH_2 }));
  });

  it('a renewal rejected with 401 goes back to the login with "Sua sessão expirou. Entre novamente."', async () => {
    await openHomeSignedIn();

    await expireSession();
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    expect(screen).toHavePathname('/login');
    expect(screen.getByText(messages.sessionExpired)).toBeTruthy();
    expect(messages.sessionExpired).toBe('Sua sessão expirou. Entre novamente.');
    expect(homeVisible()).toBe(false);
    expect(peekFakeSecureStore(SESSION_KEY)).toBeFalsy();
  });

  it('a renewal failing by network keeps the session and the home', async () => {
    await openHomeSignedIn();
    fake.on('GET', '/diary/x', { status: 401, data: TOKEN_INVALID });
    fake.on('POST', REFRESH, { networkError: true });

    let failure: unknown;
    await act(async () => {
      failure = await apiClient.get('/diary/x').catch((error: unknown) => error);
    });

    expect(failure).toBeInstanceOf(AppApiError);
    expect(failure).toMatchObject({ kind: 'network' });
    expect(sessionManager.store.getState().status).toBe('authenticated');
    expect(homeVisible()).toBe(true);
    expect(loginFormVisible()).toBe(false);
    expect(JSON.parse(peekFakeSecureStore(SESSION_KEY) ?? 'null')).toMatchObject({ refreshToken: REFRESH_1 });
  });
});

describe('trainer accounts (AUTH-13, AUTH-14, AUTH-21, AUTH-45)', () => {
  it('a trainer login is refused: nothing stored, server logout called once, trainer message on screen', async () => {
    fake.on('POST', LOGIN, loginReply(trainer, 'refresh-of-trainer'));
    fake.on('POST', LOGOUT, { status: 204 });
    await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    await fillAndSubmit(trainer.email, PASSWORD);

    expect(screen.getByText('Esta conta é de treinador. Use a versão web do EvoFit.')).toBeTruthy();
    expect(screen).toHavePathname('/login');
    expect(homeVisible()).toBe(false);
    expect(peekFakeSecureStore(SESSION_KEY)).toBeFalsy();
    expect(fakeSecureStoreCalls('set')).toHaveLength(0);
    expect(fake.callsTo('POST', LOGOUT)).toHaveLength(1);
    expect(fake.callsTo('POST', LOGOUT)[0].json).toEqual({ refresh_token: 'refresh-of-trainer' });
    expect(sessionManager.store.getState().status).toBe('anonymous');
  });

  it('a restored session whose /me answers 200 with admin: true is ended: store empty, one server logout, trainer message', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: trainer });
    fake.on('POST', LOGOUT, { status: 204 });

    await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));
    await settled();

    expect(screen).toHavePathname('/login');
    expect(screen.getByText('Esta conta é de treinador. Use a versão web do EvoFit.')).toBeTruthy();
    expect(homeVisible()).toBe(false);
    expect(peekFakeSecureStore(SESSION_KEY)).toBeFalsy();
    expect(fake.callsTo('POST', LOGOUT)).toHaveLength(1);
    expect(fake.callsTo('POST', LOGOUT)[0].json).toEqual({ refresh_token: REFRESH_1 });
    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'trainer' });
  });
});

describe('logout (AUTH-36, AUTH-38)', () => {
  it('with the server logout failing: store empty, query cache empty, login visible with no notice', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.text === 'Sair')?.onPress?.();
    });
    await openHomeSignedIn();
    fake.on('POST', LOGOUT, { status: 500 });
    queryClient.setQueryData(['diary', '2026-12-04'], { exercises: [] });
    expect(queryClient.getQueryData(['diary', '2026-12-04'])).toEqual({ exercises: [] }); // the Início may hold its own reads too

    await act(async () => router.push('/perfil'));
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(loginFormVisible()).toBe(true));
    await settled();

    expect(screen).toHavePathname('/login');
    expect(peekFakeSecureStore(SESSION_KEY)).toBeFalsy();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'user' });
    expect(fake.callsTo('POST', LOGOUT)).toHaveLength(1);
  });
});

describe('the "session expired" notice lives in memory only (AUTH-38, AUTH-46, AUTH-47)', () => {
  it('shows the notice after an expired session and no notice after a restart', async () => {
    const first = await openHomeSignedIn();
    await expireSession();
    await waitFor(() => expect(showsText(messages.sessionExpired)).toBe(true));

    await first.unmount();
    await resetAppForTest(); // restart: the end reason is not persisted anywhere
    await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));
    await settled();

    expect(screen).toHavePathname('/login');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(showsText(messages.sessionExpired)).toBe(false);
    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: null });
  });

  it('signing in again after an expired session removes the notice (a failed attempt shows only its own message)', async () => {
    await openHomeSignedIn();
    await expireSession();
    await waitFor(() => expect(showsText(messages.sessionExpired)).toBe(true));
    fake.on('POST', LOGIN, { status: 401 });

    await fillAndSubmit(user.email, PASSWORD);

    expect(showsText(messages.sessionExpired)).toBe(false);
    expect(screen.getByText(messages.invalidCredentials)).toBeTruthy();
    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: null });
  });
});

describe('rate limit (AUTH-08, AUTH-62)', () => {
  it('5 attempts with 401 then a 429 show the countdown and block the button until 0:00 (pinned clock)', async () => {
    fake.on('POST', LOGIN, ...Array.from({ length: 5 }, () => ({ status: 401 })), { status: 429, headers: { 'retry-after': '65' } });
    await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));
    jest.setSystemTime(new Date('2026-12-04T12:00:00Z')); // renderRouter turned the fake timers on

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await fillAndSubmit(user.email, PASSWORD);
      expect(fake.callsTo('POST', LOGIN)).toHaveLength(attempt);
      expect(screen.getByText(messages.invalidCredentials)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Entrar' }).props.accessibilityState.disabled).toBe(false);
    }
    await fillAndSubmit(user.email, PASSWORD);

    expect(fake.callsTo('POST', LOGIN)).toHaveLength(6);
    expect(screen.getByText('Muitas tentativas. Tente novamente em 1:05.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Entrar' }).props.accessibilityState.disabled).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText('Muitas tentativas. Tente novamente em 1:04.')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(63_000);
    });
    expect(screen.getByText('Muitas tentativas. Tente novamente em 0:01.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Entrar' }).props.accessibilityState.disabled).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.queryByText(/Muitas tentativas/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Entrar' }).props.accessibilityState.disabled).toBe(false);
    expect(fake.callsTo('POST', LOGIN)).toHaveLength(6); // the lock itself sent nothing
  });
});

describe('route state carries no secret (AUTH-24)', () => {
  const SECRETS = [PASSWORD, ACCESS_1, REFRESH_1, ACCESS_2, REFRESH_2, 'refresh-of-trainer'];

  function expectRouteClean(pathname: string) {
    expect(screen).toHavePathname(pathname);
    const searchParams = JSON.stringify(view.getSearchParams());
    const everything = `${view.getPathname()} ${view.getPathnameWithParams()} ${searchParams}`;
    expect(searchParams).toBe('{}');
    expect(SECRETS.filter((secret) => everything.includes(secret))).toEqual([]);
  }

  it('after a valid login, a logout and a refused trainer login, pathname and search params hold no password or token', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.text === 'Sair')?.onPress?.();
    });
    fake.on('POST', LOGIN, loginReply(), loginReply(trainer, 'refresh-of-trainer'));
    fake.on('GET', ME, { data: user });
    fake.on('POST', LOGOUT, { status: 204 }, { status: 204 });
    await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));
    expectRouteClean('/login');

    await fillAndSubmit(user.email, PASSWORD);
    await waitFor(() => expect(homeVisible()).toBe(true));
    expectRouteClean('/');

    await act(async () => router.push('/perfil'));
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(loginFormVisible()).toBe(true));
    await settled();
    expectRouteClean('/login');

    await fillAndSubmit(trainer.email, PASSWORD);
    expect(screen.getByText(messages.trainer)).toBeTruthy();
    expectRouteClean('/login');
  });
});
