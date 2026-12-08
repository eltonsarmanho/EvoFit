import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, useLocalSearchParams } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import {
  getAvailableTrainings,
  getCycleTrainings,
  type AvailableTrainings,
  type CycleTrainings,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

const APP_DIR = path.resolve(__dirname, '../../src/app');
// Local noon, so the local calendar date is 2026-12-04 in any time zone.
const NOW = new Date(2026, 11, 4, 12, 0, 0);

let mockDb: TestDb;
let mockOnline = true;

// The background sync (outbox, prefetch) has its own tests; these routes are about something else.
jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn(), subscribe: () => () => undefined }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCycleTrainings: jest.fn(),
  getAvailableTrainings: jest.fn(),
}));

const getCycles = jest.mocked(getCycleTrainings);
const getAvailable = jest.mocked(getAvailableTrainings);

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

function availability(templateId: number | null, cycleId: number | null): AvailableTrainings {
  return { date: '2026-12-04', templates: [], scheduled_template_id: templateId, scheduled_cycle_id: cycleId };
}

// Stands in for the detail screen (its own tests are in treinos-detail.test.tsx): shows the params it receives.
function DetailStub() {
  return <Text testID="detail-params">{JSON.stringify(useLocalSearchParams())}</Text>;
}

let client: QueryClient;
function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

async function open() {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id: 7, name: 'Maria', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout, '(tabs)/treinos/[cycleId]/[templateId]': DetailStub } }, { initialUrl: '/treinos' });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockOnline = true;
  getCycles.mockReset();
  getAvailable.mockReset();
  getCycles.mockResolvedValue(cycles);
  getAvailable.mockResolvedValue(availability(null, null));
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  jest.useRealTimers();
  mockDb.close();
});

describe('TRAIN-52: workouts list route', () => {
  it('opens the list with the mocked API: cycle and trainings', async () => {
    await open();

    expect(await screen.findByText('Ciclo Força')).toBeTruthy();
    expect(screen.getByText('Treino A')).toBeTruthy();
    expect(screen.getByText('Treino B')).toBeTruthy();
    expect(getCycles).toHaveBeenCalledTimes(1);
  });

  it('tapping a training navigates to the detail with cycleId and templateId as the only parameters', async () => {
    await open();
    await fireEvent.press(await screen.findByText('Treino B'));

    expect(screen).toHavePathname('/treinos/3/6');
    expect(JSON.parse(screen.getByTestId('detail-params').props.children)).toEqual({ cycleId: '3', templateId: '6' });
  });

  it('shows the offline banner only without a connection', async () => {
    mockOnline = false;
    await open();
    await screen.findByText('Ciclo Força');

    expect(screen.getByText(/^Sem conexão\. Seus registros/)).toBeTruthy();
  });
});

describe('TRAIN-57: the training of today', () => {
  it('opens training/<today>', async () => {
    getAvailable.mockResolvedValue(availability(5, 3));
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: /agendado para hoje/ }));

    expect(getAvailable).toHaveBeenCalledWith('2026-12-04');
    expect(screen).toHavePathname('/training/2026-12-04');
  });

  it('marks nothing when nothing is scheduled today', async () => {
    await open();
    await screen.findByText('Ciclo Força');

    expect(screen.queryByRole('button', { name: /agendado para hoje/ })).toBeNull();
  });
});
