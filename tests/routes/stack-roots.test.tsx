import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import { sessionManager } from '@/features/auth/session';

import { migrate } from '@/services/local-store/migrations';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR, studentUser } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { shownTitles } from '../support/stack-header';

let mockDb: TestDb;
let client: QueryClient;

function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

async function open(url: string, signedIn: boolean) {
  if (signedIn) {
    sessionManager.store.setState(
      { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'r', user: studentUser }, endReason: null },
      true,
    );
  }
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: url });
}

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/local-store/expo-sqlite-db', () => ({ openLocalDb: () => Promise.resolve(mockDb) }));
jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
jest.mock('@/services/endpoints/diary', () => {
  const pending = () => new Promise(() => undefined);
  return {
    ...jest.requireActual('@/services/endpoints/diary'),
    getCalendarMonth: jest.fn(pending),
    getCycleTrainings: jest.fn(pending),
    getDayExercises: jest.fn(pending),
  };
});
jest.mock('@/services/endpoints/charts', () => {
  const pending = () => new Promise(() => undefined);
  return {
    ...jest.requireActual('@/services/endpoints/charts'),
    getLoadSeries: jest.fn(pending),
    getIntensity: jest.fn(pending),
    getWeeklyLoad: jest.fn(pending),
  };
});

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

describe('NAV-04: the tab roots and the login have no stack bar', () => {
  it.each([
    ['Início', '/', 'Olá, Maria!'],
    ['Meus treinos', '/treinos', 'Treinos'],
    ['Calendário', '/diario', 'Treinos'],
    ['Evolução', '/evolucao', 'Evolução'],
  ])('%s', async (_name, url, text) => {
    await open(url, true);
    expect(await screen.findAllByText(text)).not.toHaveLength(0);
    expect(screen).toHavePathname(url);

    expect(shownTitles()).toEqual([]);
  });

  it('login', async () => {
    await open('/login', false);
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();

    expect(shownTitles()).toEqual([]);
  });
});
