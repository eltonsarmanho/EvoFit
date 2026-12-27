import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, type AlertButton } from 'react-native';
import { renderHook } from '@testing-library/react-native';

import { sessionManager } from '@/features/auth/session';
import { closeWorkout, concludeExercise, draftStore, openWorkout, selectStatus } from '@/features/training/draft-store';
import { getOutbox, startOutboxSession } from '@/features/training/outbox';
import { useSignOut } from '@/features/training/use-sign-out';
import { apiClient } from '@/services/api/client';
import type { DayExercise, DayExercises } from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';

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

const DATE = '2026-12-04';
const EXECUTE = '/diary/exercise-executions';
const DAY_PATH = `/diary/exercises/${DATE}`;
const OFFLINE_NOTICE = 'Sem conexão. Seus registros ficam no aparelho e são enviados quando a conexão voltar.';

const userA = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const userB = { id: 8, name: 'Bia Lima', email: 'bia@example.com', admin: false, super_admin: false };
const tokensOf = (id: number) => ({ accessToken: `access.${id}.sig`, refreshToken: `refresh-${id}` });

function exercise(id: number, order: number): DayExercise {
  return {
    id,
    exercise_name: `Exercício ${id}`,
    category: null,
    details: null,
    weight: '40',
    last_session_weight: null,
    last_session_date: null,
    planned_sets: 3,
    planned_reps: '10',
    urls: null,
    order,
  };
}
const day: DayExercises = { schedule_id: 10, training_type: 'Treino A', date: DATE, exercises: [exercise(1, 1), exercise(2, 2), exercise(3, 3)] };

let fake: FakeAdapter;
let client: QueryClient;
let stopSync: () => void;

type NetReading = { isConnected: boolean; isInternetReachable: boolean };
const netInfoAdd = NetInfo.addEventListener as unknown as jest.Mock;

/** Emits a connection reading to the handler `startConnectivity` registered with the (fake) NetInfo. */
async function setConnection(online: boolean) {
  const handler = netInfoAdd.mock.calls.at(-1)?.[0] as ((reading: NetReading) => void) | undefined;
  if (!handler) throw new Error('connectivity is not started');
  await act(async () => handler({ isConnected: online, isInternetReachable: online }));
}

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

const posts = () => fake.callsTo('POST', EXECUTE).map((call) => call.json as { schedule_id: number; exercise_id: number });
const keysOf = () => posts().map((body) => `${body.schedule_id}:${body.exercise_id}`);
const rowCount = async (table: string, userId?: string) =>
  (await mockDb.first<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table}${userId ? ' WHERE user_id = ?' : ''}`, userId ? [userId] : []))!.total;

/** Renders the real `training/[date]` route inside the providers the app gives it. */
async function openTraining() {
  function Layout() {
    return (
      <QueryClientProvider client={client}>
        <Slot />
      </QueryClientProvider>
    );
  }
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: `/training/${DATE}` });
}

async function conclude(position: number) {
  const buttons = await screen.findAllByRole('button', { name: 'Marcar todas as séries', includeHiddenElements: true });
  await fireEvent.press(buttons[position]);
  await flush();
}

/** Opens the workout in the store as the screen would and concludes the given exercises, in that order. */
async function concludeInStore(userId: string, ids: number[], scheduleDay: DayExercises = day) {
  await openWorkout({ userId, scheduleId: scheduleDay.schedule_id, workoutDate: DATE, exercises: scheduleDay.exercises });
  for (const id of ids) expect(await concludeExercise(id, true)).toEqual({ ok: true });
  await flush();
}

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  fake = installFakeAdapter(apiClient, { maxCalls: 200 });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  closeWorkout();
  netInfoAdd.mockClear();
  signInSeed(userA);
  stopSync = startOutboxSession();
  await flush();
  await setConnection(true);
});
afterEach(async () => {
  await setConnection(true);
  stopSync();
  getOutbox().stop();
  closeWorkout();
  jest.restoreAllMocks();
  fake.uninstall();
  mockDb.close();
});

describe('TRAIN-24, TRAIN-25, TRAIN-26, TRAIN-35: offline workout and reconnection', () => {
  it('without a connection two concluded exercises are "Pendente de envio"; on reconnecting they are sent in order and become "Salvo no servidor" only after each 2xx', async () => {
    fake.on('GET', DAY_PATH, { data: day });
    await setConnection(false);
    await openTraining();
    await screen.findByText(OFFLINE_NOTICE);

    await conclude(0);
    await conclude(0);

    expect(screen.getAllByText('Pendente de envio', { includeHiddenElements: true })).toHaveLength(2);
    expect(screen.queryByText('Salvo no servidor', { includeHiddenElements: true })).toBeNull();
    expect(posts()).toHaveLength(0);

    const first = Promise.withResolvers<void>();
    const second = Promise.withResolvers<void>();
    fake.on('POST', EXECUTE, { status: 200, data: {}, wait: first.promise }, { status: 200, data: {}, wait: second.promise });
    await setConnection(true);
    await waitFor(() => expect(posts()).toHaveLength(1));

    // The first request is on the wire and unanswered: nothing is saved yet, the second has not been sent.
    expect(keysOf()).toEqual(['10:1']);
    expect(screen.queryByText('Salvo no servidor', { includeHiddenElements: true })).toBeNull();
    expect(screen.getAllByText('Enviando…', { includeHiddenElements: true })).toHaveLength(1);

    first.resolve();
    await waitFor(() => expect(screen.getAllByText('Salvo no servidor', { includeHiddenElements: true })).toHaveLength(1));
    await waitFor(() => expect(posts()).toHaveLength(2));
    expect(keysOf()).toEqual(['10:1', '10:2']);
    expect(screen.getAllByText('Salvo no servidor', { includeHiddenElements: true })).toHaveLength(1); // the second still awaits its answer

    second.resolve();
    await waitFor(() => expect(screen.getAllByText('Salvo no servidor', { includeHiddenElements: true })).toHaveLength(2));
    expect(screen.queryByText('Pendente de envio', { includeHiddenElements: true })).toBeNull();
    expect(await rowCount('outbox', '7')).toBe(0);
    expect(screen.queryByText(OFFLINE_NOTICE)).toBeNull();
  });

  it('TRAIN-26: a failed request never turns an exercise into "Salvo no servidor"', async () => {
    fake.on('GET', DAY_PATH, { data: day });
    fake.on('POST', EXECUTE, { networkError: true });
    await openTraining();

    await conclude(0);

    await waitFor(() => expect(posts()).toHaveLength(1));
    await flush();
    expect(screen.queryByText('Salvo no servidor', { includeHiddenElements: true })).toBeNull();
    expect(screen.getAllByText('Pendente de envio', { includeHiddenElements: true })).toHaveLength(1);
  });
});

describe('TRAIN-34, TRAIN-33: restarting the app with pending items', () => {
  it('resends what was pending or sending once, without duplicating what the server already has', async () => {
    await setConnection(false);
    await concludeInStore('7', [1, 2, 3]);
    // Exercise 1 reached the server before the app closed; exercise 2 was on the wire when it died.
    await mockDb.run("DELETE FROM outbox WHERE exercise_id = 1");
    await mockDb.run("UPDATE outbox SET status = 'sending' WHERE exercise_id = 2");
    expect(posts()).toHaveLength(0);

    // Closing the app: every in-memory piece is gone, the SQLite file stays.
    stopSync();
    getOutbox().stop();
    closeWorkout();
    await resetAppForTest();
    netInfoAdd.mockClear();

    // Reopening: the session is restored and the outbox starts again.
    signInSeed(userA);
    fake.on('POST', EXECUTE, { data: {} }, { data: {} });
    stopSync = startOutboxSession();
    await flush();
    await setConnection(true);
    await flush();

    expect(keysOf().sort()).toEqual(['10:2', '10:3']);
    expect(new Set(keysOf()).size).toBe(keysOf().length);
    expect(await rowCount('outbox', '7')).toBe(0);
  });

  it('TRAIN-34: reopening the workout after the restart shows the exercises saved once the queue is drained', async () => {
    await setConnection(false);
    await concludeInStore('7', [1]);
    stopSync();
    getOutbox().stop();
    closeWorkout();
    await resetAppForTest();
    netInfoAdd.mockClear();

    signInSeed(userA);
    fake.on('GET', DAY_PATH, { data: day });
    fake.on('POST', EXECUTE, { data: {} });
    stopSync = startOutboxSession();
    await flush();
    await setConnection(true);
    await openTraining();
    await waitFor(() => expect(screen.getAllByText('Salvo no servidor', { includeHiddenElements: true })).toHaveLength(1));
    expect(keysOf()).toEqual(['10:1']);
  });
});

describe('TRAIN-39, TRAIN-40, TRAIN-42: signing out with unsent records', () => {
  let alert: jest.SpyInstance;

  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  async function openGate() {
    const hook = await renderHook(() => useSignOut());
    await act(async () => {
      await hook.result.current.requestSignOut();
    });
    const [title, message, buttons] = alert.mock.calls.at(-1) as [string, string | undefined, AlertButton[]];
    const press = async (text: string) => {
      await act(async () => {
        await buttons.find((button) => button.text === text)?.onPress?.();
      });
      await flush();
    };
    return { title, message, labels: buttons.map((button) => button.text), press };
  }

  it('online, "Tentar enviar agora" empties the queue and signs out', async () => {
    fake.on('POST', EXECUTE, { networkError: true }, { data: {} });
    await concludeInStore('7', [1, 2]);
    expect(await rowCount('outbox', '7')).toBeGreaterThan(0);

    const gate = await openGate();
    expect(gate.title).toMatch(/registros? não enviados?/);
    expect(gate.labels).toEqual(['Cancelar', 'Tentar enviar agora', 'Sair e descartar']);
    fake.on('POST', EXECUTE, { data: {} }, { data: {} });
    await gate.press('Tentar enviar agora');

    expect(sessionManager.store.getState().status).toBe('anonymous');
    expect(new Set(keysOf())).toEqual(new Set(['10:1', '10:2']));
    expect(await rowCount('outbox')).toBe(0);
    expect(await rowCount('drafts')).toBe(0);
  });

  it('offline, "Sair e descartar" erases the local data of the user and signs out without sending', async () => {
    await setConnection(false);
    await concludeInStore('7', [1, 2]);

    const gate = await openGate();
    expect(gate.title).toBe('2 registros não enviados');
    expect(gate.message).toBe('Os 2 registros não enviados serão perdidos.');
    expect(gate.labels).toEqual(['Cancelar', 'Sair e descartar']);
    await gate.press('Sair e descartar');

    expect(sessionManager.store.getState().status).toBe('anonymous');
    expect(await rowCount('outbox')).toBe(0);
    expect(await rowCount('drafts')).toBe(0);
    expect(await rowCount('response_cache')).toBe(0);
    expect(posts()).toHaveLength(0);
  });
});

describe('TRAIN-36, TRAIN-37, TRAIN-18: another user on the same device', () => {
  it('user B signing in on the device of A sees nothing of A and nothing of A is sent', async () => {
    await setConnection(false);
    await concludeInStore('7', [1, 2]);
    // A's session ends without the sign-out gate (expired): A's rows stay on the device (TRAIN-37).
    sessionManager.end('expired');
    await flush();
    expect(await rowCount('outbox', '7')).toBe(2);
    closeWorkout();

    await setConnection(true);
    await act(async () => {
      await sessionManager.signIn(userB, tokensOf(8));
    });
    await flush();

    expect(await rowCount('outbox', '7')).toBe(0);
    expect(await rowCount('drafts', '7')).toBe(0);
    expect(posts()).toHaveLength(0);

    // B opens the very same training: it starts untouched, with no concluded exercise of A.
    fake.on('GET', DAY_PATH, { data: day });
    await openTraining();
    await screen.findAllByRole('button', { name: 'Marcar todas as séries', includeHiddenElements: true });
    expect(screen.queryByText('Pendente de envio', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('Salvo no servidor', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('Concluído', { includeHiddenElements: true })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Marcar todas as séries', includeHiddenElements: true })).toHaveLength(3);
    expect(selectStatus(draftStore.getState(), 1)).toBe('not_done');
    expect(draftStore.getState().userId).toBe('8');
    expect(posts()).toHaveLength(0);
  });
});
