import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Slot } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { sessionManager } from '@/features/auth/session';
import { AppApiError } from '@/services/api/errors';
import {
  getCycleTrainings,
  getDayExercises,
  type CycleTrainings,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { hiddenHeaderTitles, safeAreaEdges, shownHeaders, shownTitles } from '../support/stack-header';

const APP_DIR = path.resolve(__dirname, '../../src/app');
// Local noon, so the local calendar date is 2026-12-04 in any time zone.
const NOW = new Date(2026, 11, 4, 12, 0, 0);

let mockDb: TestDb;
// The background sync (outbox, prefetch) has its own tests; these routes are about something else.
jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn(), subscribe: () => () => undefined }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true, isOnline: () => true }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCycleTrainings: jest.fn(),
  getDayExercises: jest.fn(),
}));

const getCycles = jest.mocked(getCycleTrainings);
const getDay = jest.mocked(getDayExercises);

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [
      { template_id: 5, name: 'Treino A', level: 2, frequency: '3x por semana', exercise_count: 8, scheduled_count: 2 },
      {
        template_id: 6,
        name: 'Treino B',
        level: 1,
        frequency: null,
        exercise_count: 1,
        scheduled_count: 0,
        exercises: [{ exercise_name: 'Supino reto', category: 'Peito', planned_sets: 3, planned_reps: '12' }],
      },
    ],
  },
];

let client: QueryClient;
function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

async function open(url: string) {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id: 7, name: 'Maria', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: url });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  jest.clearAllMocks();
  getCycles.mockResolvedValue(cycles);
  getDay.mockRejectedValue(new Error('not needed'));
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => {
  jest.useRealTimers();
  mockDb.close();
});

describe('TRAIN-53: detail route', () => {
  it('opens the detail of the training named by the ids', async () => {
    await open('/treinos/3/6');

    expect(await screen.findByText('Nível 1')).toBeTruthy();
    expect(shownTitles()).toEqual(['Treino B']); // NAV-14: the name is the bar's title
    expect(screen.queryByText('Treino B')).toBeNull(); // NAV-18: and is not repeated in the body
    expect(screen.getByText('Supino reto')).toBeTruthy();
    expect(screen.getByText('3 séries · 12 repetições')).toBeTruthy();
    expect(screen.queryByText(/Agendado/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Agendar' })).toBeNull();
    expect(screen.queryByText('Treino A')).toBeNull();
  });

  it('reads only the cycle list: no day exercises', async () => {
    await open('/treinos/3/6');
    await screen.findByText('Nível 1');

    expect(getCycles).toHaveBeenCalled();
    expect(getDay).not.toHaveBeenCalled();
  });

  it.each([
    ['unknown template', '/treinos/3/99'],
    ['unknown cycle', '/treinos/99/5'],
    ['non numeric ids', '/treinos/abc/xyz'],
  ])('%s shows "Treino não encontrado."', async (_name, url) => {
    await open(url);

    expect(await screen.findByText('Treino não encontrado.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Agendar' })).toBeNull();
  });
});

describe('navigation-ux: the native bar of the training detail', () => {
  it('NAV-03, NAV-15: while the list loads the bar shows "Treino"', async () => {
    getCycles.mockReturnValue(new Promise(() => undefined));
    await open('/treinos/3/5');

    expect(await screen.findByLabelText('Carregando treino')).toBeTruthy();
    expect(shownTitles()).toEqual(['Treino']);
  });

  it('NAV-15, NAV-19: a failed list shows "Treino", keeps "Tentar de novo" and has no "Voltar" in the body', async () => {
    getCycles.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await open('/treinos/3/5');

    expect(await screen.findByText('Não foi possível carregar os treinos.')).toBeTruthy();
    expect(shownTitles()).toEqual(['Treino']);
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Voltar' })).toHaveLength(1); // the bar's, opened without history
  });

  it('NAV-15, NAV-19: a training not found shows "Treino" and has no "Voltar" in the body', async () => {
    await open('/treinos/3/99');

    expect(await screen.findByText('Treino não encontrado.')).toBeTruthy();
    expect(shownTitles()).toEqual(['Treino']);
    expect(screen.getAllByRole('button', { name: 'Voltar' })).toHaveLength(1);
  });

  it('NAV-09: opened without history, "Voltar" goes to /treinos', async () => {
    await open('/treinos/3/5');
    await screen.findByText('Nível 2');

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    await waitFor(() => expect(screen).toHavePathname('/treinos'));
  });

  it('NAV-05, NAV-16: pushed from the list, the native back stays, labelled "Meus treinos"', async () => {
    await open('/treinos');
    await act(async () => router.push('/treinos/3/5' as never));
    await screen.findByText('Nível 2');

    expect(shownTitles()).toEqual(['Treino A']);
    expect(hiddenHeaderTitles()).toContain('Meus treinos');
    expect(shownHeaders()[0].backTitle).toBeUndefined(); // NAV-16: the label comes from the previous screen
    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull();
  });

  it('NAV-23: the body leaves the top inset to the bar', async () => {
    await open('/treinos/3/5');
    await screen.findByText('Nível 2');

    expect(safeAreaEdges()).toEqual([{ top: 'off', right: 'additive', bottom: 'additive', left: 'additive' }]);
  });
});
