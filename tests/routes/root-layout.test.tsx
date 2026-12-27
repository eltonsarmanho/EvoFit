import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import { StrictMode } from 'react';
import { Alert, AppState } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { apiClient } from '@/services/api/client';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { peekFakeSecureStore, resetFakeSecureStore, setItemAsync } from '../support/fake-secure-store';
import { APP_DIR } from '../support/render-routes';
import { shownTitles } from '../support/stack-header';
import { resetAppForTest } from '../support/reset-app';
import { useGarminAutoSync } from '@/features/garmin/use-garmin-auto-sync';
import { usePolarAutoSync } from '@/features/profile/use-polar-auto-sync';

// Mocks that must exist before the real root layout is imported: the splash module is replaced, the
// SecureStore is the in-memory fake and AsyncStorage is the global jest mock (tests/setup-async-storage.js).
// The background sync (outbox, prefetch) has its own tests; these routes are about something else.
jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
const mockLoadSettings = jest.fn();
const mockResetSettings = jest.fn();
jest.mock('@/features/settings/store', () => ({
  ...jest.requireActual('@/features/settings/store'),
  loadSettings: (userId: string) => mockLoadSettings(userId),
  resetSettings: () => mockResetSettings(),
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hide: jest.fn(),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: jest.fn(() => [true, null]) }));
jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const SESSION_KEY = 'evofit.session.v1';
const FIRST_RUN_KEY = 'evofit.first-run.v1';
const ME = '/auth/mobile/me';
const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const stored = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1', user };

const preventAutoHide = jest.mocked(SplashScreen.preventAutoHideAsync);
const hide = jest.mocked(SplashScreen.hide);

let fake: FakeAdapter;

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

async function seedStoredSession() {
  await setItemAsync(SESSION_KEY, JSON.stringify(stored));
}

/** Renders the REAL src/app tree, root layout included. */
async function renderApp(initialUrl: string, options: { strict?: boolean } = {}) {
  return renderRouter(APP_DIR, { initialUrl, wrapper: options.strict ? StrictMode : undefined });
}

async function settled() {
  await act(async () => {
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
  });
}

const loginFormVisible = () => screen.queryByLabelText('E-mail') !== null;
const homeVisible = () => screen.queryByText(/^Olá/) !== null;

beforeEach(async () => {
  resetFakeSecureStore();
  await AsyncStorage.clear();
  await AsyncStorage.setItem(FIRST_RUN_KEY, '1'); // not the first launch
  await resetAppForTest();
  hide.mockClear();
  fake = installFakeAdapter(apiClient);
});
afterEach(async () => {
  await settled();
  jest.restoreAllMocks();
  fake.uninstall();
});

describe('splash and restoring (AUTH-15)', () => {
  it('renders no route (not even the login) and keeps the splash while restore is pending; hides it once afterwards', async () => {
    const gate = deferred<string | null>();
    jest.spyOn(AsyncStorage, 'getItem').mockImplementationOnce(() => gate.promise);

    await renderApp('/');

    expect(preventAutoHide).toHaveBeenCalled(); // called at module scope, before any render
    expect(sessionManager.store.getState().status).toBe('restoring');
    expect(loginFormVisible()).toBe(false);
    expect(homeVisible()).toBe(false);
    expect(hide).not.toHaveBeenCalled();

    await act(async () => {
      gate.resolve('1');
    });
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    expect(hide).toHaveBeenCalledTimes(1);
    await settled();
    expect(hide).toHaveBeenCalledTimes(1);
  });
});

describe('BRAND-03: the fonts', () => {
  const fonts = jest.mocked(useFonts);
  afterEach(() => fonts.mockImplementation(() => [true, null]));

  it('keeps the splash and shows no screen while the fonts load', async () => {
    fonts.mockImplementation(() => [false, null]);

    await renderApp('/');
    await settled();

    expect(loginFormVisible()).toBe(false);
    expect(hide).not.toHaveBeenCalled();
  });

  it('a font that fails to load does not hold the app: the login shows with the system font', async () => {
    fonts.mockImplementation(() => [false, new Error('font')]);

    await renderApp('/');

    await waitFor(() => expect(loginFormVisible()).toBe(true));
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('asks for the four font files of the tokens', async () => {
    await renderApp('/');

    expect(Object.keys(fonts.mock.calls[0][0] as object).sort()).toEqual(['Exo2_700Bold', 'Inter_400Regular', 'Inter_500Medium', 'Inter_600SemiBold']);
  });
});

describe('initial route by stored session (AUTH-15, AUTH-16, AUTH-20)', () => {
  it('without a stored session, "/" shows the login', async () => {
    await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    expect(screen).toHavePathname('/login');
    expect(homeVisible()).toBe(false);
    expect(fake.calls).toHaveLength(0);
    expect(shownTitles()).toEqual([]); // NAV-04: the login has no bar
  });

  it("CONF-09, CONF-10: loads the student's settings on sign in and when the app returns", async () => {
    mockLoadSettings.mockClear();
    const listen = jest.spyOn(AppState, 'addEventListener');
    listen.mockClear();
    await seedStoredSession();
    fake.on('GET', ME, { data: user });

    await renderApp('/');
    await waitFor(() => expect(mockLoadSettings).toHaveBeenCalledWith('7'));
    mockLoadSettings.mockClear();
    await act(async () => listen.mock.calls.forEach(([, listener]) => listener('active')));

    expect(mockLoadSettings).toHaveBeenCalledWith('7');
  });

  it('CONF-11: without a session the app follows the device', async () => {
    mockResetSettings.mockClear();
    mockLoadSettings.mockClear();

    await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    expect(mockResetSettings).toHaveBeenCalled();
    expect(mockLoadSettings).not.toHaveBeenCalled();
  });

  it('with a stored session, "/" shows the home with no network call to restore (only the background /me)', async () => {
    await seedStoredSession();
    const gate = deferred();
    fake.on('GET', ME, { data: user, wait: gate.promise });

    await renderApp('/');
    await waitFor(() => expect(homeVisible()).toBe(true));

    expect(screen).toHavePathname('/');
    expect(screen.getByText('Olá, Ana!')).toBeTruthy();
    expect(loginFormVisible()).toBe(false);
    expect(shownTitles()).toEqual([]); // NAV-04: the home has no bar
    // /me still unanswered; the only auth call (the Início reads its own data from the diary endpoints)
    expect(fake.calls.map((call) => `${call.method} ${call.url}`).filter((call) => call.includes('/auth/'))).toEqual([
      `GET http://api.test/api${ME}`,
    ]);
    // every other call is a read of the Início: the month calendar, the cycles, the watch state and the
    // profile (the trainer's name, HOME-20), the notices of the bell (HFN-16), never a workout (HOME-19), and of the student's settings (CONF-10)
    const others = fake.calls.map((call) => call.url).filter((url) => !url.includes('/auth/'));
    expect(others.every((url) => /\/diary\/calendar\/(month|cycle-trainings)|\/devices\/(garmin|polar)\/credentials|\/users\/(profile|settings)|\/student\/notices|\/app\/version/.test(url))).toBe(true);
    gate.resolve();
  });

  it('garmin-connection: signed in, the tabs mount the automatic sync and the Início shows the watch card', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
    fake.on('GET', '/devices/garmin/credentials', { data: { has_credentials: true, is_token_valid: true } });
    fake.on('GET', '/devices/polar/credentials', { data: { is_authorized: false } });

    await renderApp('/');
    await waitFor(() => expect(homeVisible()).toBe(true));

    expect(useGarminAutoSync).toHaveBeenCalled();
    expect(usePolarAutoSync).toHaveBeenCalled();
    // WATCH-01: the Início shows the connected watch (here the Garmin), no longer a fixed Garmin card
    expect(await screen.findByRole('button', { name: /^Relógio Garmin\./ })).toBeTruthy();
  });

  it('watch-home: signed in, /relogios shows the choice with its native bar', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
    fake.on('GET', '/devices/garmin/credentials', { data: { has_credentials: false } });
    fake.on('GET', '/devices/polar/credentials', { data: { is_authorized: false } });

    await renderApp('/relogios');

    expect(await screen.findByText('Escolha qual relógio conectar para ver seus treinos no EvoFit.')).toBeTruthy();
    expect(shownTitles()).toEqual(['Relógios']);
    // WATCH-06: with no screen before it, back goes to the Início.
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    await waitFor(() => expect(screen).toHavePathname('/'));
  });

  it('watch-home: the choice screen needs a session', async () => {
    await renderApp('/relogios');

    await waitFor(() => expect(screen).toHavePathname('/login'));
  });

  it('garmin-connection: the watch screen needs a session', async () => {
    await renderApp('/relogio');

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(screen.queryByLabelText('Senha da Garmin')).toBeNull();
  });

  it('garmin-connection: signed in, /relogio shows the watch screen with its bar', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
    fake.on('GET', '/devices/garmin/credentials', { data: { has_credentials: false } });

    await renderApp('/relogio');

    expect(await screen.findByText('Não conectado')).toBeTruthy();
    expect(shownTitles()).toEqual(['Relógio Garmin']);
  });

  it('body-figure: the history of weight and fat needs a session', async () => {
    await renderApp('/peso-gordura');

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(screen.queryByText('Gordura corporal')).toBeNull();
  });

  it('body-figure: signed in, /peso-gordura shows the history with its bar', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
    fake.on('GET', '/body-composition/history', {
      data: {
        total: 1,
        measurements: [{ id: 1, measurement_date: '2026-12-01', weight: 70, body_fat_percentage: 20 }],
        weight_trend: null,
        latest_weight: 70,
        weight_change: null,
      },
    });

    await renderApp('/peso-gordura');

    expect(await screen.findByText('Gordura corporal')).toBeTruthy();
    expect(shownTitles()).toEqual(['Peso e gordura']);
  });

  it('polar-connection: the Polar screen needs a session', async () => {
    await renderApp('/relogio-polar');

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(screen.queryByRole('button', { name: 'Conectar Polar' })).toBeNull();
  });

  it('polar-connection: signed in, /relogio-polar shows the Polar screen with its bar', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
    fake.on('GET', '/devices/polar/credentials', { data: { is_authorized: false } });

    await renderApp('/relogio-polar');

    expect(await screen.findByRole('button', { name: 'Conectar Polar' })).toBeTruthy();
    expect(shownTitles()).toEqual(['Relógio Polar']);
  });

  it('calls /me exactly once per mount even under StrictMode', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user }, { data: user });
    jest.spyOn(console, 'error').mockImplementation(() => undefined); // react-native-screens warns about findNodeHandle under StrictMode

    await renderApp('/', { strict: true });
    await waitFor(() => expect(homeVisible()).toBe(true));
    await settled();

    expect(fake.callsTo('GET', ME)).toHaveLength(1);
  });
});

describe('route guards without a session (AUTH-18)', () => {
  it.each([
    ['/', '/'],
    ['/(tabs)', '/(tabs)'],
    ['a path that does not exist', '/qualquer-coisa'],
  ])('a deep link to %s ends at the login form', async (_label, url) => {
    await renderApp(url);
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    // observed: the default unmatched-route screen is NOT behind the guard; src/app/+not-found.tsx
    // redirects to "/", and the guard then sends the anonymous user to the login
    expect(screen).toHavePathname('/login');
    expect(homeVisible()).toBe(false);
  });
});

describe('route guards with a session (AUTH-19)', () => {
  beforeEach(async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
  });

  it('a deep link to /login ends at the home', async () => {
    await renderApp('/login');
    await waitFor(() => expect(homeVisible()).toBe(true));

    expect(screen).toHavePathname('/');
    expect(loginFormVisible()).toBe(false);
  });

  it('a deep link to a path that does not exist ends at the home', async () => {
    await renderApp('/qualquer-coisa');
    await waitFor(() => expect(homeVisible()).toBe(true));

    expect(screen).toHavePathname('/');
  });

  it.each([['push'], ['replace']] as const)('router.%s("/login") at run time ends at the home', async (method) => {
    await renderApp('/');
    await waitFor(() => expect(homeVisible()).toBe(true));

    await act(async () => {
      router[method]('/login');
    });
    await settled();

    expect(screen).toHavePathname('/');
    expect(homeVisible()).toBe(true);
    expect(loginFormVisible()).toBe(false);
  });
});

describe('guard flips (AUTH-06, AUTH-36; design risk: Stack.Protected false to true)', () => {
  it('login: valid credentials lead to the home, canGoBack() is false and the path is "/"', async () => {
    fake.on('POST', '/auth/mobile/login', {
      data: { access_token: 'aaa.bbb.ccc', refresh_token: 'refresh-9', token_type: 'bearer', expires_in: 900, user },
    });
    await renderApp('/');
    await waitFor(() => expect(loginFormVisible()).toBe(true));
    expect(screen).toHavePathname('/login');

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'ana@example.com');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'minha-senha');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(homeVisible()).toBe(true));

    expect(screen).toHavePathname('/');
    expect(router.canGoBack()).toBe(false); // the login screen is not left in the history
    expect(loginFormVisible()).toBe(false);
    expect(JSON.parse(peekFakeSecureStore(SESSION_KEY) ?? 'null')).toMatchObject({ refreshToken: 'refresh-9' });
  });

  it('logout: Sair then confirm leads to the login with canGoBack() false and no notice', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
    fake.on('POST', '/auth/mobile/logout', { status: 204 });
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.text === 'Sair')?.onPress?.();
    });
    await renderApp('/');
    await waitFor(() => expect(homeVisible()).toBe(true));

    await act(async () => router.push('/perfil'));
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    expect(screen).toHavePathname('/login');
    expect(router.canGoBack()).toBe(false);
    expect(homeVisible()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(peekFakeSecureStore(SESSION_KEY)).toBeFalsy();
  });

  it('a session that ends as expired while on the home leads to the login with its notice and no history', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
    fake.on('POST', '/auth/mobile/logout', { status: 204 });
    await renderApp('/');
    await waitFor(() => expect(homeVisible()).toBe(true));

    await act(async () => {
      sessionManager.end('expired');
    });
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    expect(screen).toHavePathname('/login');
    expect(router.canGoBack()).toBe(false);
    expect(screen.getByText('Sua sessão expirou. Entre novamente.')).toBeTruthy();
  });
});

describe('the workout route is behind the session guard (TRAIN-01)', () => {
  const WORKOUT = '/training/2026-12-04';
  const DAY = '/diary/exercises/2026-12-04';

  it('an anonymous deep link to the workout ends at the login and never asks for the workout', async () => {
    await renderApp(WORKOUT);
    await waitFor(() => expect(loginFormVisible()).toBe(true));

    expect(screen).toHavePathname('/login');
    expect(fake.callsTo('GET', DAY)).toHaveLength(0);
  });

  it('a signed-in user reaches the workout screen with only the date as parameter', async () => {
    await seedStoredSession();
    fake.on('GET', ME, { data: user });
    fake.on('GET', DAY, { status: 404, data: { detail: 'not found' } });

    await renderApp(WORKOUT);

    expect(await screen.findByText('Nenhum treino agendado para este dia.')).toBeTruthy();
    expect(screen).toHavePathname(WORKOUT);
    expect(screen).toHaveSearchParams({ date: '2026-12-04' });
    expect(loginFormVisible()).toBe(false);
  });
});
