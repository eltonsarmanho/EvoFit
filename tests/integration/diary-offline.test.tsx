import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { act, cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { sessionManager } from '@/features/auth/session';
import { localIsoDate } from '@/features/training/domain/dates';
import { getOutbox, startOutboxSession } from '@/features/training/outbox';
import { apiClient } from '@/services/api/client';
import type { CalendarMonth, CycleTrainings, DayExercise, DayExercises, Execution } from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';
import { putResponse } from '@/services/local-store/response-cache-repo';

import { installFakeAdapter, type FakeAdapter, type FakeReply } from '../support/fake-adapter';
import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/local-store/expo-sqlite-db', () => ({ openLocalDb: () => Promise.resolve(mockDb) }));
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

// Local noon, so the local calendar date is 2026-12-04 in any time zone; the diary opens on that month.
const NOW = new Date(2026, 11, 4, 12, 0, 0);
const MONTH_ISO = localIsoDate(NOW).slice(0, 7);
const THIS_MONTH = `calendar:${MONTH_ISO}`;
const DATE = '2026-12-02';
const MONTH_PATH = '/diary/calendar/month';
const DAY_PATH = `/diary/exercises/${DATE}`;
const EXECUTIONS_PATH = '/diary/exercise-executions';
const CYCLES_PATH = '/diary/calendar/cycle-trainings';

const userA = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const userB = { id: 8, name: 'Bia Lima', email: 'bia@example.com', admin: false, super_admin: false };
const tokensOf = (id: number) => ({ accessToken: `access.${id}.sig`, refreshToken: `refresh-${id}` });

const exercise: DayExercise = {
  id: 1,
  exercise_name: 'Supino',
  category: null,
  details: null,
  weight: '99kg',
  last_session_weight: null,
  last_session_date: null,
  planned_sets: 3,
  planned_reps: '10',
  urls: null,
  order: 1,
};
const day: DayExercises = { schedule_id: 10, training_type: 'Treino A', date: DATE, exercises: [exercise] };
const executions: Execution[] = [{ exercise_id: 1, actual_weight: '40kg', sets_completed: 3 }];
const december: CalendarMonth = {
  days: [{ date: `${MONTH_ISO}-02`, scheduled_training: 'Treino A', intensity_zone: 'Zona 3' }],
  summary: { total_days_scheduled: 8, total_activities: 5 },
};
const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [
      {
        template_id: 5,
        name: 'Treino A',
        level: 2,
        frequency: null,
        exercise_count: 8,
        scheduled_count: 2,
        scheduled_dates: [{ date: DATE, has_executions: true, completed: true }],
      },
    ],
  },
];

let fake: FakeAdapter;
let client: QueryClient;
let stopSync: () => void;

/** Lets promise chains (sql.js, engine, stores) run to the end. */
async function flush(rounds = 300) {
  await act(async () => {
    for (let i = 0; i < rounds; i += 1) await Promise.resolve();
  });
}

function signInSeed(user: typeof userA) {
  sessionManager.store.setState(
    { status: 'authenticated', generation: 1, session: { ...tokensOf(user.id), user }, endReason: null },
    true,
  );
}

/** Queues the same reply for the next calls of every diary read, dropping what was queued before. */
function reply(...replies: FakeReply[]) {
  fake.uninstall();
  fake = installFakeAdapter(apiClient, { maxCalls: 400 });
  for (const path of [MONTH_PATH, DAY_PATH, EXECUTIONS_PATH, CYCLES_PATH]) fake.on('GET', path, ...replies);
}
const online = () => {
  fake.uninstall();
  fake = installFakeAdapter(apiClient, { maxCalls: 400 });
  for (let i = 0; i < 10; i += 1) {
    fake.on('GET', MONTH_PATH, { data: december });
    fake.on('GET', DAY_PATH, { data: day });
    fake.on('GET', EXECUTIONS_PATH, { data: executions });
    fake.on('GET', CYCLES_PATH, { data: cycles });
  }
};
const offline = () => reply(...Array.from({ length: 10 }, () => ({ networkError: true })));
const serverError = (status: number) => reply(...Array.from({ length: 10 }, () => ({ status, data: {} })));

// A transient failure without a stored copy is retried twice (1 s, 2 s of the fake clock) before the error shows.
const SLOW = { timeout: 8000 };
jest.setTimeout(20_000);

const cachedKeys = async (userId: string) =>
  (await mockDb.all<{ key: string }>('SELECT key FROM response_cache WHERE user_id = ? ORDER BY key', [userId])).map((row) => row.key);

/** Waits until the copies of user 7 include all the given keys. */
async function storedWith(...keys: string[]) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const stored = await cachedKeys('7');
    if (keys.every((key) => stored.includes(key))) return;
    await flush(50);
  }
  throw new Error(`not stored: ${keys.join(', ')}`);
}

function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

/** Opens a route as a fresh launch of the app: a new query cache, so only the stored copy is left. */
async function open(url: string) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: url });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  resetFakeSecureStore();
  await resetAppForTest();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  fake = installFakeAdapter(apiClient, { maxCalls: 400 });
  signInSeed(userA);
  stopSync = startOutboxSession();
  await flush();
});
afterEach(async () => {
  client.clear(); // cancels reads still retrying, so they cannot reach the next test
  stopSync();
  getOutbox().stop();
  jest.useRealTimers();
  fake.uninstall();
  mockDb.close();
});

describe('DIARY-35, DIARY-36: opened online, reopened without a connection', () => {
  it('the month reopens from the stored copy with "Atualizado há"', async () => {
    online();
    await open('/diario');
    expect(await screen.findByText('Treinos agendados: 8')).toBeTruthy();
    expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();
    await storedWith(THIS_MONTH);
    await cleanup();

    offline();
    await open('/diario');

    expect(await screen.findByText('Treinos agendados: 8')).toBeTruthy();
    expect(screen.getByText('Z3')).toBeTruthy();
    expect(screen.getByText(/^Atualizado há /)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('the day reopens with its registered load, from the stored copies of the day and its executions', async () => {
    online();
    await open(`/diario/${DATE}`);
    expect(await screen.findByText('Carga registrada: 40kg')).toBeTruthy();
    await storedWith(...['calendar:2026-12', 'executions:10', `exercises:${DATE}`]);
    await cleanup();

    offline();
    await open(`/diario/${DATE}`);

    expect(await screen.findByText('Carga registrada: 40kg')).toBeTruthy();
    expect(screen.getByText('Supino')).toBeTruthy();
    expect(screen.getByText(/^Atualizado há /)).toBeTruthy();
    expect(screen.queryByText('99kg', { exact: false })).toBeNull();
  });

  it('a 5xx also falls back to the stored copy', async () => {
    online();
    await open('/diario');
    await screen.findByText('Treinos agendados: 8');
    await storedWith(THIS_MONTH);
    await cleanup();

    serverError(503);
    await open('/diario');

    expect(await screen.findByText('Treinos agendados: 8')).toBeTruthy();
    expect(screen.getByText(/^Atualizado há /)).toBeTruthy();
  });
});

describe('DIARY-37: a 4xx never uses the stored copy', () => {
  it('shows the read error instead of the copy', async () => {
    await putResponse(mockDb, '7', THIS_MONTH, december, Date.now() - 60_000);
    serverError(400);
    await open('/diario');

    expect(await screen.findByText('Não foi possível carregar o mês. Tente de novo.', {}, SLOW)).toBeTruthy();
    expect(screen.queryByText('Treinos agendados: 8')).toBeNull();
    expect(screen.queryByText(/^Atualizado há /)).toBeNull();
  });
});

describe('DIARY-38: an invalid stored copy is ignored', () => {
  it('behaves as if there were no copy', async () => {
    await putResponse(mockDb, '7', THIS_MONTH, { days: 'not a list' }, Date.now() - 60_000);
    offline();
    await open('/diario');

    expect(await screen.findByText('Não foi possível carregar o mês. Tente de novo.', {}, SLOW)).toBeTruthy();
    expect(screen.queryByText(/^Atualizado há /)).toBeNull();
    expect(screen.queryByText(/^Treinos agendados/)).toBeNull();
  });
});

describe('DIARY-35, DIARY-39: another user on the same device', () => {
  it('user B signing in finds no copy of A and sees an error, not the data of A', async () => {
    online();
    await open(`/diario/${DATE}`);
    await screen.findByText('Carga registrada: 40kg');
    await storedWith(...['calendar:2026-12', 'executions:10']);
    await cleanup();

    // A's session ends without the sign-out gate: A's copies stay on the device until another user enters.
    sessionManager.end('expired');
    await flush();
    expect(await cachedKeys('7')).toContain('calendar:2026-12');

    await act(async () => {
      await sessionManager.signIn(userB, tokensOf(8));
    });
    await flush();

    expect((await cachedKeys('7')).filter((key) => key.startsWith('calendar:') || key.startsWith('executions:'))).toEqual([]);

    offline();
    await open('/diario');

    expect(await screen.findByText('Não foi possível carregar o mês. Tente de novo.', {}, SLOW)).toBeTruthy();
    expect(screen.queryByText('Treinos agendados: 8')).toBeNull();
    expect(screen.queryByText(/^Atualizado há /)).toBeNull();
  });
});

describe('DIARY-12, DIARY-36: a month never opened, without a connection', () => {
  it('shows the error and no invented data', async () => {
    offline();
    await open('/diario');

    expect(await screen.findByText('Não foi possível carregar o mês. Tente de novo.', {}, SLOW)).toBeTruthy();
    expect(screen.queryByText(/^Treinos agendados/)).toBeNull();
    expect(screen.queryByText(/^Atualizado há /)).toBeNull();
    expect(screen.queryByTestId('day-dot')).toBeNull();
  });

  it('another month, never opened, shows the error even though the current month is stored', async () => {
    online();
    await open('/diario');
    await screen.findByText('Treinos agendados: 8');
    await storedWith(THIS_MONTH);
    await cleanup();

    offline();
    await open('/diario');
    await screen.findByText('Treinos agendados: 8');
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));

    expect(await screen.findByText('Não foi possível carregar o mês. Tente de novo.', {}, SLOW)).toBeTruthy();
    expect(screen.queryByText('Treinos agendados: 8')).toBeNull();
  });
});
