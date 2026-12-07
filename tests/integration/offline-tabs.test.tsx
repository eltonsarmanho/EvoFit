import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { render } from '@testing-library/react-native';
import { Slot } from 'expo-router';
import { act, cleanup, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { AxiosError } from 'axios';
import { ActivityIndicator } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { getOutbox, startOutboxSession } from '@/features/training/outbox';
import { apiClient } from '@/services/api/client';
import { migrate } from '@/services/local-store/migrations';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR, studentUser } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/local-store/expo-sqlite-db', () => ({ openLocalDb: () => Promise.resolve(mockDb) }));

const netInfoAdd = jest.mocked(NetInfo.addEventListener);
const previousAdapter = apiClient.defaults.adapter;
let client: QueryClient;
let stopSync: () => void;

// A failed read may be retried twice (1 s and 2 s) before the error shows.
jest.setTimeout(20_000);

function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  apiClient.defaults.adapter = async (config) => {
    throw new AxiosError('Network Error', 'ERR_NETWORK', config);
  };
  sessionManager.store.setState(
    { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'r', user: studentUser }, endReason: null },
    true,
  );
  stopSync = startOutboxSession();
  const handler = netInfoAdd.mock.calls.at(-1)?.[0];
  await act(async () => handler?.({ isConnected: false, isInternetReachable: false } as never));
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(async () => {
  await cleanup();
  client.clear();
  stopSync();
  getOutbox().stop();
  apiClient.defaults.adapter = previousAdapter;
});

type Node = { type?: string; children?: unknown[] | null };
/** Whether any activity indicator is drawn. The tree is walked by hand: its props are circular. */
function spinning(node: unknown = screen.toJSON()): boolean {
  if (Array.isArray(node)) return node.some((child) => spinning(child));
  if (!node || typeof node !== 'object') return false;
  const { type, children } = node as Node;
  return type === 'ActivityIndicator' || spinning(children ?? []);
}

describe('HARD-10: every tab without internet and without a stored copy', () => {
  it('sees an indicator when one is drawn (the check below is not blind)', async () => {
    await render(<ActivityIndicator />);
    expect(spinning()).toBe(true);
  });

  it.each([
    ['Início', '/'],
    ['Treinos', '/treinos'],
    ['Diário', '/diario'],
    ['Evolução', '/evolucao'],
    ['Perfil', '/perfil'],
  ])('%s says it is offline and stops loading', async (_, url) => {
    await renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: url });

    expect((await screen.findAllByText(/Sem conexão/)).length).toBeGreaterThan(0);
    expect((await screen.findAllByRole('button', { name: 'Tentar de novo' }, { timeout: 8000 })).length).toBeGreaterThan(0);
    await waitFor(() => expect(spinning()).toBe(false), { timeout: 8000 });
  });
});
