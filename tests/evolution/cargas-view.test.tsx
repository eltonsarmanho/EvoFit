import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { CargasView } from '@/features/evolution/components/cargas-view';
import { AppApiError } from '@/services/api/errors';
import { getCycleTrainings, type CycleTrainings } from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';
import { putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true, isOnline: () => true }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
  useSession: () => ({ user: { id: 7 } }),
}));
jest.mock('@/features/training/use-local-concluded-dates', () => ({
  useLocalConcludedCounts: () => new Map(),
  useLocalConcludedDates: () => new Set(),
}));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCycleTrainings: jest.fn(),
}));

const read = jest.mocked(getCycleTrainings);
const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [{ template_id: 5, name: 'Treino A', level: 2, frequency: null, exercise_count: 8, scheduled_count: 2, scheduled_dates: [] }],
  },
];

let client: QueryClient;
beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  read.mockReset().mockResolvedValue(cycles);
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

const open = () =>
  render(
    <QueryClientProvider client={client}>
      <CargasView refresh={0} />
    </QueryClientProvider>,
  );

it('shows the trainings of the active cycles', async () => {
  await open();

  expect(await screen.findByRole('radio', { name: 'Treino A' })).toBeTruthy();
});

it('says it could not load and tries again', async () => {
  read.mockRejectedValue(new AppApiError('http', { status: 400 }));
  await open();
  expect(await screen.findByText('Não foi possível carregar as cargas. Tente de novo.')).toBeTruthy();

  read.mockResolvedValue(cycles);
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

  expect(await screen.findByRole('radio', { name: 'Treino A' })).toBeTruthy();
});

it('labels the stored copy with its age', async () => {
  await putResponse(mockDb, '7', 'cycle-trainings', cycles, Date.now() - 5 * 60_000);
  read.mockRejectedValue(new AppApiError('network'));
  await open();

  expect(await screen.findByRole('radio', { name: 'Treino A' })).toBeTruthy();
  expect(screen.getByText('Atualizado há 5 min')).toBeTruthy();
});
