import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { sessionManager } from '@/features/auth/session';
import {
  getAvailableTrainings,
  getCycleTrainings,
  getDayExercises,
  scheduleTraining,
  type CycleTrainings,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

const APP_DIR = path.resolve(__dirname, '../../src/app');
// Local noon, so the local calendar date is 2026-12-04 in any time zone.
const NOW = new Date(2026, 11, 4, 12, 0, 0);

let mockDb: TestDb;
// The background sync (outbox, prefetch) has its own tests; these routes are about something else.
jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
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
  getAvailableTrainings: jest.fn(),
  getDayExercises: jest.fn(),
  scheduleTraining: jest.fn(),
}));

const getCycles = jest.mocked(getCycleTrainings);
const getAvailable = jest.mocked(getAvailableTrainings);
const getDay = jest.mocked(getDayExercises);
const schedule = jest.mocked(scheduleTraining);

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [
      { template_id: 5, name: 'Treino A', level: 2, frequency: '3x por semana', exercise_count: 8, scheduled_count: 2 },
      { template_id: 6, name: 'Treino B', level: 1, frequency: null, exercise_count: 6, scheduled_count: 0 },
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
  getAvailable.mockResolvedValue({ date: '2026-12-04', templates: [], scheduled_template_id: null, scheduled_cycle_id: null });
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

    expect(await screen.findByText('Treino B')).toBeTruthy();
    expect(screen.getByText('Nível 1')).toBeTruthy();
    expect(screen.getByText('6 exercícios')).toBeTruthy();
    expect(screen.getByText('Agendado 0 vezes')).toBeTruthy();
    expect(screen.queryByText('Treino A')).toBeNull();
  });

  it('reads only the cycle list: no day exercises, no available trainings', async () => {
    await open('/treinos/3/6');
    await screen.findByText('Treino B');

    expect(getCycles).toHaveBeenCalled();
    expect(getDay).not.toHaveBeenCalled();
    expect(getAvailable).not.toHaveBeenCalled();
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

describe('TRAIN-62: schedule then "Executar agora"', () => {
  it('scheduling for today and tapping "Executar agora" opens training/<date>', async () => {
    schedule.mockResolvedValue({ schedule_id: 9, training_date: '2026-12-04' });
    await open('/treinos/3/5');
    await screen.findByText('Treino A');

    await fireEvent.press(screen.getByLabelText('Hoje'));
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));
    expect(await screen.findByText('Treino agendado.')).toBeTruthy();
    expect(schedule).toHaveBeenCalledWith({ training_date: '2026-12-04', template_id: 5, cycle_id: 3 });

    await fireEvent.press(screen.getByRole('button', { name: 'Executar agora' }));

    expect(screen).toHavePathname('/training/2026-12-04');
  });
});
