import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { refreshCharts } from '@/features/garmin/sync';
import { PolarCard } from '@/features/profile/components/polar-card';
import { resetPolarSync } from '@/features/profile/polar';
import { AppApiError } from '@/services/api/errors';
import { getPolarState, syncPolarActivities } from '@/services/endpoints/polar';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/endpoints/polar', () => ({ getPolarState: jest.fn(), syncPolarActivities: jest.fn() }));
jest.mock('@/features/garmin/sync', () => ({ refreshCharts: jest.fn(() => Promise.resolve()) }));
jest.mock('@/features/training/queries', () => ({ shouldRetry: () => false }));
let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
const mockEnv: { webUrl?: string } = {};
jest.mock('@/config/env', () => ({
  env: {
    apiUrl: 'http://api.test/api',
    get webUrl() {
      return mockEnv.webUrl;
    },
  },
}));

const read = jest.mocked(getPolarState);
const sync = jest.mocked(syncPolarActivities);
const charts = jest.mocked(refreshCharts);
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
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  mockOnline = true;
  mockEnv.webUrl = undefined;
  read.mockReset().mockResolvedValue({ is_authorized: true });
  sync.mockReset();
  charts.mockClear();
  resetPolarSync();
  signIn();
});
afterEach(() => client.clear());

const open = () =>
  render(
    <QueryClientProvider client={client}>
      <PolarCard />
    </QueryClientProvider>,
  );
const press = (name: string) => act(async () => void fireEvent.press(screen.getByRole('button', { name })));
const ready = () => screen.findByRole('button', { name: 'Sincronizar Polar' });

it('shows a connected watch with the sync button (PROF-14)', async () => {
  await open();

  await ready();
  expect(screen.getByText('Conectado')).toBeTruthy();
  expect(screen.queryByText('Conecte o Polar pelo site do EvoFit.')).toBeNull();
});

it('a watch not connected points to the website, without a link when none is configured (PROF-15)', async () => {
  read.mockResolvedValue({ is_authorized: false });
  await open();

  expect(await screen.findByText('Não conectado')).toBeTruthy();
  expect(screen.getByText('Conecte o Polar pelo site do EvoFit.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Abrir o site' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Sincronizar Polar' })).toBeNull();
});

it('opens the configured website (PROF-15)', async () => {
  mockEnv.webUrl = 'https://example.com';
  read.mockResolvedValue({ is_authorized: false });
  const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await open();
  await screen.findByRole('button', { name: 'Abrir o site' });

  await press('Abrir o site');

  expect(openUrl).toHaveBeenCalledWith('https://example.com');
});

it('syncs once at a time, with progress, then the count and the charts reload (PROF-16)', async () => {
  let release!: (value: { success: boolean; saved: number; updated: number }) => void;
  sync.mockReturnValue(new Promise((resolve) => (release = resolve)));
  await open();
  await ready();

  await press('Sincronizar Polar');
  await press('Sincronizar Polar');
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

  await press('Sincronizar Polar');
  expect(charts).not.toHaveBeenCalled();
  await press('Sincronizar Polar');
  expect(charts).toHaveBeenCalledTimes(1);
});

it.each([
  ['a refused sync', () => sync.mockResolvedValue({ success: false, saved: 0, updated: 0 })],
  ['an error', () => sync.mockRejectedValue(new AppApiError('http', { status: 500 }))],
])('%s says it failed and allows another try (PROF-17)', async (_name, arrange) => {
  arrange();
  await open();
  await ready();

  await press('Sincronizar Polar');

  expect(screen.getByText('Não foi possível sincronizar o Polar.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Sincronizar Polar' }).props.accessibilityState.disabled).toBe(false);
  expect(read).toHaveBeenCalledTimes(2);
});

it('drops the result when another student signed in meanwhile', async () => {
  let release!: (value: { success: boolean; saved: number; updated: number }) => void;
  sync.mockReturnValue(new Promise((resolve) => (release = resolve)));
  await open();
  await ready();
  await press('Sincronizar Polar');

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

  expect(screen.getByRole('button', { name: 'Sincronizar Polar' }).props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText('Precisa de internet.')).toBeTruthy();
});

it('keeps the progress and the single call when the card is closed and opened again (PROF-16)', async () => {
  let release!: (value: { success: boolean; saved: number; updated: number }) => void;
  sync.mockReturnValue(new Promise((resolve) => (release = resolve)));
  const first = await open();
  await ready();
  await press('Sincronizar Polar');
  await first.unmount();

  await open();
  await ready();
  expect(screen.getByText('Sincronizando seu relógio…')).toBeTruthy();
  await press('Sincronizar Polar');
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
  await press('Sincronizar Polar');

  await act(async () => signIn(id));
  expect(screen.queryByText('Sincronizando seu relógio…')).toBeNull();
  expect(screen.getByRole('button', { name: 'Sincronizar Polar' }).props.accessibilityState.disabled).toBe(false);
  await press('Sincronizar Polar');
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
  await press('Sincronizar Polar');
  expect(screen.getByText('2 atividades novas.')).toBeTruthy();

  await act(async () => signIn());

  expect(screen.queryByText('2 atividades novas.')).toBeNull();
});
