import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { dropGarmin, refreshCharts } from '@/features/garmin/sync';
import { PolarScreen } from '@/features/profile/components/polar-screen';
import { resetPolarSync, syncPolar } from '@/features/profile/polar';
import { AppApiError } from '@/services/api/errors';
import {
  completePolarConnection,
  disconnectPolar,
  getPolarState,
  startPolarConnection,
  syncPolarActivities,
} from '@/services/endpoints/polar';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/endpoints/polar', () => ({
  getPolarState: jest.fn(),
  syncPolarActivities: jest.fn(),
  startPolarConnection: jest.fn(),
  completePolarConnection: jest.fn(),
  disconnectPolar: jest.fn(),
}));
const mockHeader = jest.fn();
jest.mock('@/components/navigation/stack-header', () => ({
  StackHeader: (props: object) => {
    mockHeader(props);
    return null;
  },
}));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('expo-linking', () => ({ createURL: () => 'evofit://polar' }));
let mockExpoGo = false;
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => mockExpoGo }));
jest.mock('expo/internal/bundle-origin', () => ({ getBundleOrigin: () => 'http://192.168.0.10:8081' }));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));
jest.mock('@/services/local-store/response-cache-repo', () => ({
  getResponse: jest.fn(() => Promise.resolve(null)),
  putResponse: jest.fn(() => Promise.resolve()),
}));
let mockGarmin: object | undefined;
jest.mock('@/features/garmin/sync', () => ({
  refreshCharts: jest.fn(() => Promise.resolve()),
  dropGarmin: jest.fn(() => Promise.resolve('none')),
  useGarminState: () => ({ data: mockGarmin }),
}));
jest.mock('@/features/training/queries', () => ({ shouldRetry: () => false }));
let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline, isOnline: () => mockOnline }));

const read = jest.mocked(getPolarState);
const sync = jest.mocked(syncPolarActivities);
const charts = jest.mocked(refreshCharts);
const dropOther = jest.mocked(dropGarmin);
const start = jest.mocked(startPolarConnection);
const complete = jest.mocked(completePolarConnection);
const remove = jest.mocked(disconnectPolar);
const browser = jest.mocked(WebBrowser.openAuthSessionAsync);

const LOGIN = 'https://flow.polar.com/oauth2/authorization?client_id=x&state=s1';
const answer = (query: string) => ({ type: 'success' as const, url: `evofit://polar?${query}` });
let client: QueryClient;

// As in the app, each sign-in is a new generation; it also keeps a call left pending by one test out of the next.
let generation = 0;
function signIn(id = 7) {
  generation += 1;
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation,
      session: { accessToken: 'a', refreshToken: 'r', user: { id, name: 'Ana', email: 'a@b.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
}

beforeEach(() => {
  jest.restoreAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  mockOnline = true;
  mockExpoGo = false;
  read.mockReset().mockResolvedValue({ is_authorized: true });
  sync.mockReset();
  charts.mockClear();
  mockGarmin = undefined;
  // No Garmin connected: connecting the Polar disconnects nothing (WATCH-08).
  dropOther.mockReset().mockResolvedValue('none');
  start.mockReset().mockResolvedValue(LOGIN);
  complete.mockReset().mockResolvedValue(undefined);
  remove.mockReset().mockResolvedValue(undefined);
  browser.mockReset().mockResolvedValue(answer('state=s1&code=CODE-123'));
  resetPolarSync();
  signIn();
});
afterEach(() => client.clear());

const open = () =>
  render(
    <QueryClientProvider client={client}>
      <PolarScreen />
    </QueryClientProvider>,
  );
const press = (name: string) => act(async () => void fireEvent.press(screen.getByRole('button', { name })));
const ready = () => screen.findByRole('button', { name: 'Sincronizar agora' });

it('shows a connected watch with sync, disconnect and what the Polar delivers (PROF-14, POL-09)', async () => {
  await open();

  await ready();
  expect(screen.getByText('Conectado')).toBeTruthy();
  expect(screen.getByText('A Polar entrega só os treinos enviados ao Polar Flow depois da conexão.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Desconectar relógio' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Conectar Polar' })).toBeNull();
});

const notConnected = async () => {
  read.mockResolvedValue({ is_authorized: false });
  const view = await open();
  await screen.findByRole('button', { name: 'Conectar Polar' });
  return view;
};

it('offers to connect inside the app, saying the password is not seen (POL-01)', async () => {
  await notConnected();

  expect(screen.getByText('Não conectado')).toBeTruthy();
  expect(screen.getByText('Você vai entrar na sua conta Polar. O EvoFit não vê sua senha.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Sincronizar agora' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Desconectar relógio' })).toBeNull();
});

it('connects in the system window and shows "Conectado" only after reading the server (POL-02, POL-03)', async () => {
  await notConnected();
  let confirm!: (value: { is_authorized: boolean }) => void;
  read.mockReturnValue(new Promise((resolve) => (confirm = resolve)));

  await press('Conectar Polar');

  expect(start).toHaveBeenCalledWith('evofit://polar');
  expect(browser).toHaveBeenCalledWith(LOGIN, 'evofit://polar', { preferEphemeralSession: true });
  expect(complete).toHaveBeenCalledWith('CODE-123', 's1');
  expect(screen.queryByText('Conectado')).toBeNull();
  await act(async () => confirm({ is_authorized: true }));
  expect(await screen.findByText('Conectado')).toBeTruthy();
});

it('asks Expo Go to return to its own address on the development computer (POL-13)', async () => {
  mockExpoGo = true;
  const address = 'exp://192.168.0.10:8081/--/polar';
  browser.mockResolvedValue({ type: 'success', url: `${address}?state=s1&code=CODE-123` });
  await notConnected();

  await press('Conectar Polar');

  expect(start).toHaveBeenCalledWith(address);
  expect(browser).toHaveBeenCalledWith(LOGIN, address, { preferEphemeralSession: true });
  expect(complete).toHaveBeenCalledWith('CODE-123', 's1');
});

it('keeps the code out of the cache, the screen and the log (POL-08)', async () => {
  const logs = (['log', 'warn', 'error'] as const).map((level) => jest.spyOn(console, level).mockImplementation(() => undefined));
  complete.mockRejectedValue(new AppApiError('http', { status: 502 }));
  await notConnected();

  await press('Conectar Polar');

  expect(JSON.stringify(client.getQueryCache().getAll().map((query) => [query.queryKey, query.state.data]))).not.toContain('CODE-123');
  expect(client.getMutationCache().getAll()).toEqual([]);
  expect(screen.queryByText(/CODE-123/)).toBeNull();
  for (const log of logs) expect(JSON.stringify(log.mock.calls)).not.toContain('CODE-123');
});

it.each([
  ['closes the window', { type: 'cancel' as const }],
  ['dismisses the window', { type: 'dismiss' as const }],
  ['denies the access', answer('state=s1&error=access_denied')],
])('a student who %s stays not connected (POL-04)', async (_name, result) => {
  browser.mockResolvedValue(result as never);
  await notConnected();

  await press('Conectar Polar');

  expect(screen.getByText('Conexão cancelada.')).toBeTruthy();
  expect(screen.getByText('Não conectado')).toBeTruthy();
  expect(complete).not.toHaveBeenCalled();
});

it('names the pending consents (POL-05)', async () => {
  complete.mockRejectedValue(new AppApiError('http', { status: 403 }));
  await notConnected();

  await press('Conectar Polar');

  expect(screen.getByText('Aceite os consentimentos no Polar Flow e tente de novo.')).toBeTruthy();
});

it.each([
  ['the server cannot start', () => start.mockRejectedValue(new AppApiError('http', { status: 503 }))],
  ['the server cannot finish', () => complete.mockRejectedValue(new AppApiError('http', { status: 502 }))],
  ['the answer is of another request', () => browser.mockResolvedValue(answer('state=other&code=c'))],
  ['the answer has no code', () => browser.mockResolvedValue(answer('state=s1'))],
  ['the Polar answers another error', () => browser.mockResolvedValue(answer('state=s1&error=server_error'))],
])('when %s it says so and allows another try (POL-06)', async (_name, arrange) => {
  arrange();
  await notConnected();

  await press('Conectar Polar');

  expect(screen.getByText('Não foi possível conectar o Polar. Tente de novo.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Conectar Polar' }).props.accessibilityState.disabled).toBe(false);
});

it('does not complete an answer of another request', async () => {
  browser.mockResolvedValue(answer('state=other&code=c'));
  await notConnected();

  await press('Conectar Polar');

  expect(complete).not.toHaveBeenCalled();
});

it('a connection the server did confirm shows as connected even if the call failed (POL-03)', async () => {
  complete.mockRejectedValue(new AppApiError('network'));
  await notConnected();
  read.mockResolvedValue({ is_authorized: true });

  await press('Conectar Polar');

  expect(await screen.findByText('Conectado')).toBeTruthy();
  expect(screen.queryByText('Não foi possível conectar o Polar. Tente de novo.')).toBeNull();
});

it('cannot connect without internet (POL-07)', async () => {
  mockOnline = false;
  await notConnected();

  expect(screen.getByRole('button', { name: 'Conectar Polar' }).props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText('Precisa de internet.')).toBeTruthy();
});

it('ignores another tap while the window is open, even after the screen is opened again', async () => {
  browser.mockReturnValue(new Promise(() => undefined));
  const first = await notConnected();

  await press('Conectar Polar');
  await first.unmount();
  await open();
  await screen.findByRole('button', { name: 'Conectar Polar' });
  await press('Conectar Polar');

  expect(start).toHaveBeenCalledTimes(1);
});

it('drops the connection when another student signed in while the window was open', async () => {
  let close!: (value: ReturnType<typeof answer>) => void;
  browser.mockReturnValue(new Promise((resolve) => (close = resolve)) as never);
  await notConnected();
  await press('Conectar Polar');

  signIn(9);
  await act(async () => close(answer('state=s1&code=CODE-123')));

  expect(complete).not.toHaveBeenCalled();
  expect(screen.queryByText('Não foi possível conectar o Polar. Tente de novo.')).toBeNull();
});

const askToDisconnect = async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  // The spy outlives a test: only this test's dialog counts.
  alert.mockClear();
  await open();
  await ready();
  await press('Desconectar relógio');
  return alert;
};

it('asks before disconnecting, saying what stops and what stays (POL-14)', async () => {
  const alert = await askToDisconnect();

  const [title, message, buttons] = alert.mock.calls[0];
  expect(title).toBe('Desconectar o Polar?');
  expect(message).toBe('Novos treinos do Polar deixam de chegar. Os já recebidos continuam no EvoFit.');
  expect(buttons?.map((button) => [button.text, button.style])).toEqual([
    ['Cancelar', 'cancel'],
    ['Desconectar', 'destructive'],
  ]);
  expect(remove).not.toHaveBeenCalled();
});

it('shows "Não conectado" only after the server confirms (POL-15)', async () => {
  let release!: () => void;
  remove.mockReturnValue(new Promise<void>((resolve) => (release = resolve)));
  const alert = await askToDisconnect();

  await act(async () => alert.mock.calls[0][2]?.[1].onPress?.());
  expect(screen.getByText('Conectado')).toBeTruthy();
  read.mockResolvedValue({ is_authorized: false });
  await act(async () => release());

  expect(await screen.findByText('Não conectado')).toBeTruthy();
});

it('a refused disconnection keeps the watch connected and says so (POL-15)', async () => {
  remove.mockRejectedValue(new AppApiError('http', { status: 502 }));
  const alert = await askToDisconnect();

  await act(async () => alert.mock.calls[0][2]?.[1].onPress?.());

  expect(screen.getByText('Não foi possível desconectar o Polar. Tente de novo.')).toBeTruthy();
  expect(screen.getByText('Conectado')).toBeTruthy();
});

it('a sync after a refused disconnection shows its own progress and result (PROF-16)', async () => {
  remove.mockRejectedValue(new AppApiError('http', { status: 502 }));
  const release = pendingSync();
  const alert = await askToDisconnect();
  await act(async () => alert.mock.calls[0][2]?.[1].onPress?.());

  await press('Sincronizar agora');
  expect(screen.getByText('Sincronizando seu relógio…')).toBeTruthy();
  expect(screen.queryByText('Não foi possível desconectar o Polar. Tente de novo.')).toBeNull();
  await release(2);

  expect(screen.getByText('2 atividades novas.')).toBeTruthy();
});

it('shows "Não conectado" after the server confirms even if the next read fails (POL-15)', async () => {
  const alert = await askToDisconnect();
  read.mockRejectedValue(new AppApiError('network'));

  await act(async () => alert.mock.calls[0][2]?.[1].onPress?.());

  expect(await screen.findByText('Não conectado')).toBeTruthy();
});

it('says it could not confirm a connection whose state cannot be read (POL-03)', async () => {
  await notConnected();
  read.mockRejectedValue(new AppApiError('network'));

  await press('Conectar Polar');

  expect(screen.getByText('Não foi possível confirmar a conexão.')).toBeTruthy();
  expect(screen.queryByText('Conectado')).toBeNull();
});

const disabled = (name: string) => screen.getByRole('button', { name }).props.accessibilityState.disabled;

it('holds "Desconectar" during a sync and "Sincronizar" during a disconnection', async () => {
  const release = pendingSync();
  remove.mockReturnValue(new Promise<void>(() => undefined));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  alert.mockClear();
  await open();
  await ready();

  await press('Sincronizar agora');
  expect(disabled('Desconectar relógio')).toBe(true);
  await release(0);
  expect(disabled('Desconectar relógio')).toBe(false);

  await press('Desconectar relógio');
  await act(async () => alert.mock.calls[0][2]?.[1].onPress?.());
  expect(disabled('Sincronizar agora')).toBe(true);
});

it('shows the connection in progress on its button', async () => {
  browser.mockReturnValue(new Promise(() => undefined));
  await notConnected();

  await press('Conectar Polar');

  expect(screen.getByRole('button', { name: 'Conectar Polar' }).props.accessibilityState.busy).toBe(true);
});

it('a late failure of a previous session does not touch the new one (PROF-17)', async () => {
  let fail!: (reason: Error) => void;
  sync.mockReturnValueOnce(new Promise((_resolve, reject) => (fail = reject)));
  const release = pendingSync();
  await open();
  await ready();
  await press('Sincronizar agora');
  await act(async () => signIn(9));
  await press('Sincronizar agora');

  await act(async () => fail(new AppApiError('network')));

  expect(screen.queryByText('Não foi possível sincronizar o Polar.')).toBeNull();
  expect(screen.getByText('Sincronizando seu relógio…')).toBeTruthy();
  await release(1);
  expect(screen.getByText('1 atividade nova.')).toBeTruthy();
});

it('syncs once at a time, with progress, then the count and the charts reload (PROF-16)', async () => {
  let release!: (value: { success: boolean; saved: number; updated: number }) => void;
  sync.mockReturnValue(new Promise((resolve) => (release = resolve)));
  await open();
  await ready();

  await press('Sincronizar agora');
  await press('Sincronizar agora');
  expect(screen.getByText('Sincronizando seu relógio…')).toBeTruthy();
  await act(async () => release({ success: true, saved: 2, updated: 0 }));

  expect(sync).toHaveBeenCalledTimes(1);
  expect(screen.getByText('2 atividades novas.')).toBeTruthy();
  expect(charts).toHaveBeenCalledWith('7');
});

it('changed activities reload the charts, and nothing new leaves them alone (PROF-16)', async () => {
  sync.mockResolvedValueOnce({ success: true, saved: 0, updated: 0 }).mockResolvedValueOnce({ success: true, saved: 0, updated: 3 });
  await open();
  await ready();

  await press('Sincronizar agora');
  expect(charts).not.toHaveBeenCalled();
  await press('Sincronizar agora');
  expect(charts).toHaveBeenCalledTimes(1);
});

it.each([
  ['a refused sync', () => sync.mockResolvedValue({ success: false, saved: 0, updated: 0 })],
  ['an error', () => sync.mockRejectedValue(new AppApiError('http', { status: 500 }))],
])('%s says it failed and allows another try (PROF-17)', async (_name, arrange) => {
  arrange();
  await open();
  await ready();

  await press('Sincronizar agora');

  expect(screen.getByText('Não foi possível sincronizar o Polar.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Sincronizar agora' }).props.accessibilityState.disabled).toBe(false);
  expect(read).toHaveBeenCalledTimes(2);
});

it('drops the result when another student signed in meanwhile', async () => {
  let release!: (value: { success: boolean; saved: number; updated: number }) => void;
  sync.mockReturnValue(new Promise((resolve) => (release = resolve)));
  await open();
  await ready();
  await press('Sincronizar agora');

  signIn(9);
  await act(async () => release({ success: true, saved: 2, updated: 0 }));

  expect(screen.queryByText('2 atividades novas.')).toBeNull();
  expect(charts).not.toHaveBeenCalled();
});

it('an unknown state is not called "Não conectado"', async () => {
  read.mockRejectedValue(new AppApiError('network'));
  await open();

  expect(await screen.findByText('Não foi possível confirmar a conexão.')).toBeTruthy();
  expect(screen.queryByText('Não conectado')).toBeNull();
  expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
});

it('cannot sync without internet', async () => {
  mockOnline = false;
  await open();
  await ready();

  expect(screen.getByRole('button', { name: 'Sincronizar agora' }).props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText('Precisa de internet.')).toBeTruthy();
});

it('keeps the progress and the single call when the screen is closed and opened again (PROF-16)', async () => {
  let release!: (value: { success: boolean; saved: number; updated: number }) => void;
  sync.mockReturnValue(new Promise((resolve) => (release = resolve)));
  const first = await open();
  await ready();
  await press('Sincronizar agora');
  await first.unmount();

  await open();
  await ready();
  expect(screen.getByText('Sincronizando seu relógio…')).toBeTruthy();
  await press('Sincronizar agora');
  await act(async () => release({ success: true, saved: 1, updated: 0 }));

  expect(sync).toHaveBeenCalledTimes(1);
  expect(screen.getByText('1 atividade nova.')).toBeTruthy();
});

const pendingSync = () => {
  let release!: (value: { success: boolean; saved: number; updated: number }) => void;
  sync.mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
  return (saved: number) => act(async () => release({ success: true, saved, updated: 0 }));
};

it.each([
  ['the same student signs in again', 7],
  ['another student signs in', 9],
])('a sync still pending does not hold the card when %s (PROF-16, PROF-17)', async (_name, id) => {
  const releaseFirst = pendingSync();
  const releaseSecond = pendingSync();
  await open();
  await ready();
  await press('Sincronizar agora');

  await act(async () => signIn(id));
  expect(screen.queryByText('Sincronizando seu relógio…')).toBeNull();
  expect(screen.getByRole('button', { name: 'Sincronizar agora' }).props.accessibilityState.disabled).toBe(false);
  await press('Sincronizar agora');
  await releaseFirst(5);

  expect(sync).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Sincronizando seu relógio…')).toBeTruthy();
  await releaseSecond(1);
  expect(screen.getByText('1 atividade nova.')).toBeTruthy();
});

it('a finished result does not come back after signing in again', async () => {
  sync.mockResolvedValue({ success: true, saved: 2, updated: 0 });
  await open();
  await ready();
  await press('Sincronizar agora');
  expect(screen.getByText('2 atividades novas.')).toBeTruthy();

  await act(async () => signIn());

  expect(screen.queryByText('2 atividades novas.')).toBeNull();
});

it('holds "Conectar Polar" while a disconnection still reads the state', async () => {
  const alert = await askToDisconnect();
  read.mockReturnValue(new Promise(() => undefined));

  await act(async () => alert.mock.calls[0][2]?.[1].onPress?.());

  expect((await screen.findByRole('button', { name: 'Conectar Polar' })).props.accessibilityState.busy).toBe(true);
});

it('another student signing in before the disconnection answers keeps their own watch', async () => {
  let release!: () => void;
  remove.mockReturnValue(new Promise<void>((resolve) => (release = resolve)));
  const alert = await askToDisconnect();
  await act(async () => alert.mock.calls[0][2]?.[1].onPress?.());

  await act(async () => signIn(9));
  await act(async () => release());

  expect(screen.getByText('Conectado')).toBeTruthy();
});

it('a connection that finishes with the screen closed is not called unconfirmed', async () => {
  let close!: (value: ReturnType<typeof answer>) => void;
  browser.mockReturnValue(new Promise((resolve) => (close = resolve)) as never);
  const first = await notConnected();
  await press('Conectar Polar');
  await first.unmount();
  read.mockResolvedValue({ is_authorized: true });

  await act(async () => close(answer('state=s1&code=CODE-123')));
  await open();

  expect(await screen.findByText('Conectado')).toBeTruthy();
  expect(screen.queryByText('Não foi possível confirmar a conexão.')).toBeNull();
});

it('while connecting there is no "unconfirmed" message and no sync', async () => {
  browser.mockReturnValue(new Promise(() => undefined));
  await notConnected();
  await press('Conectar Polar');
  expect(screen.queryByText('Não foi possível confirmar a conexão.')).toBeNull();

  await act(async () => syncPolar('7', client));

  expect(sync).not.toHaveBeenCalled();
});

it('shows when the last sync was, and reads it again after syncing (POL-20)', async () => {
  read.mockResolvedValue({ is_authorized: true, last_successful_sync: new Date(Date.now() - 3 * 3_600_000).toISOString() });
  sync.mockResolvedValue({ success: true, saved: 0, updated: 0 });
  await open();
  await ready();
  expect(screen.getByText('Última sincronização há 3 h')).toBeTruthy();
  read.mockResolvedValue({ is_authorized: true, last_successful_sync: new Date(Date.now() - 2 * 3_600_000).toISOString() });

  await press('Sincronizar agora');

  expect(await screen.findByText('Última sincronização há 2 h')).toBeTruthy();
});

it('goes back to the Início when opened without a previous screen (POL-19, WATCH-13)', async () => {
  await open();
  await ready();

  expect(mockHeader).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Relógio Polar', parent: '/' }));
});

it('"Tentar de novo" reads the state again', async () => {
  read.mockRejectedValue(new AppApiError('network'));
  await open();
  await screen.findByRole('button', { name: 'Tentar de novo' });
  read.mockResolvedValue({ is_authorized: true });

  await press('Tentar de novo');

  expect(await screen.findByText('Conectado')).toBeTruthy();
});

it('says the watch got connected, and forgets it on the next visit', async () => {
  const first = await notConnected();
  read.mockResolvedValue({ is_authorized: true });
  await press('Conectar Polar');
  expect(await screen.findByText('Relógio conectado.')).toBeTruthy();

  await first.unmount();
  await open();
  await ready();

  expect(screen.queryByText('Relógio conectado.')).toBeNull();
});

it('a canceled connection is not repeated on the next visit', async () => {
  browser.mockResolvedValue({ type: 'cancel' } as never);
  const first = await notConnected();
  await press('Conectar Polar');
  expect(screen.getByText('Conexão cancelada.')).toBeTruthy();

  await first.unmount();
  await open();
  await screen.findByRole('button', { name: 'Conectar Polar' });

  expect(screen.queryByText('Conexão cancelada.')).toBeNull();
});

it('does not mention a failed sync while offline', async () => {
  sync.mockRejectedValue(new AppApiError('network'));
  const first = await open();
  await ready();
  await press('Sincronizar agora');
  expect(screen.getByText('Não foi possível sincronizar o Polar.')).toBeTruthy();

  await first.unmount();
  mockOnline = false;
  await open();
  await ready();

  expect(screen.queryByText('Não foi possível sincronizar o Polar.')).toBeNull();
});

describe('one watch at a time (WATCH-07, 08, 09)', () => {
  const ONLY_ONE = 'Só um relógio fica conectado. Ao conectar outro, o atual é desconectado. As atividades já sincronizadas continuam no histórico.';

  it.each([
    ['a Garmin that is connected', { has_credentials: true, is_token_valid: true }, true],
    ['a Garmin whose login expired', { has_credentials: true, is_token_valid: false }, true],
    ['no Garmin', { has_credentials: false }, false],
    ['a Garmin not read yet', undefined, false],
  ])('with %s, the notice is shown before "Conectar Polar": %s', async (_name, garmin, shown) => {
    mockGarmin = garmin;
    await notConnected();

    expect(screen.queryByText(ONLY_ONE) !== null).toBe(shown);
  });

  it('says nothing about it on a connected Polar', async () => {
    mockGarmin = { has_credentials: true, is_token_valid: true };
    await open();
    await ready();

    expect(screen.queryByText(ONLY_ONE)).toBeNull();
  });

  it('after connecting, asks to disconnect the Garmin and shows "Relógio conectado."', async () => {
    await notConnected();
    read.mockResolvedValue({ is_authorized: true });

    await press('Conectar Polar');

    expect(dropOther).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Relógio conectado.')).toBeTruthy();
  });

  it('says the Garmin stayed when it could not be disconnected, keeping the Polar connected', async () => {
    dropOther.mockResolvedValue('failed');
    await notConnected();
    read.mockResolvedValue({ is_authorized: true });

    await press('Conectar Polar');

    expect(await screen.findByText('Conectado. Não foi possível desconectar o Garmin. Desconecte pela tela dele.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sincronizar agora' })).toBeTruthy();
  });

  it('keeps the Garmin when the student cancels the Polar login', async () => {
    browser.mockResolvedValue({ type: 'cancel' as const } as never);
    await notConnected();

    await press('Conectar Polar');

    expect(dropOther).not.toHaveBeenCalled();
  });
});

it('UXS-30: offers "Trocar de relógio" only while the Polar is the only connected watch', async () => {
  await open();
  await ready();
  expect(screen.getByRole('link', { name: 'Trocar de relógio' })).toBeTruthy();
  await screen.unmount();

  mockGarmin = { has_credentials: true, is_token_valid: true };
  await open();
  await ready();
  expect(screen.queryByRole('link', { name: 'Trocar de relógio' })).toBeNull();
});
