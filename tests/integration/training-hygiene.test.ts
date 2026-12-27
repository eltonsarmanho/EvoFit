import { inspect } from 'util';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { createElement } from 'react';

import { performLogin } from '@/features/auth/login-flow';
import { sessionManager } from '@/features/auth/session';
import { closeWorkout, concludeExercise, retryExercise, setLoad } from '@/features/training/draft-store';
import { getOutbox, startOutboxSession } from '@/features/training/outbox';
import { apiClient } from '@/services/api/client';
import { postExecution, type DayExercise, type DayExercises } from '@/services/endpoints/diary';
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
const PASSWORD = 'S3nha-Secreta!9';
const ACCESS = 'acc1.pay1.sig1';
const REFRESH = 'refresh-token-one';
/** An `actual_weight` text that cannot appear in any log by chance. */
const WEIGHT = '137.5';
const TOKENS_AND_PASSWORD = [PASSWORD, ACCESS, REFRESH];
const SECRETS = [...TOKENS_AND_PASSWORD, WEIGHT];

const student = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };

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

const LOG_METHODS = ['log', 'info', 'warn', 'error', 'debug'] as const;
let logged: string[];
let fake: FakeAdapter;
let client: QueryClient;
let stopSync: () => void;

const leaked = (text: string, secrets: string[] = SECRETS) => secrets.filter((secret) => text.includes(secret));

async function flush(rounds = 300) {
  await act(async () => {
    for (let i = 0; i < rounds; i += 1) await Promise.resolve();
  });
}

/** Every row of every table, as text. */
async function dumpDatabase(): Promise<string> {
  const tables = await mockDb.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
  const dumps: string[] = [];
  for (const { name } of tables) dumps.push(name, JSON.stringify(await mockDb.all(`SELECT * FROM ${name}`)));
  return dumps.join('\n');
}

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  await sessionManager.restore();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  logged = [];
  for (const method of LOG_METHODS) {
    jest.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(args.map((arg) => inspect(arg, { depth: 8 })).join(' '));
    });
  }
  fake = installFakeAdapter(apiClient, { maxCalls: 200 });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  closeWorkout();
});
afterEach(async () => {
  stopSync?.();
  getOutbox().stop();
  closeWorkout();
  jest.restoreAllMocks();
  fake.uninstall();
  mockDb.close();
});

/** Signs in with the real flow (the password and tokens are in play), then opens the real workout route. */
async function signInAndOpen() {
  fake.on('POST', '/auth/mobile/login', {
    data: { access_token: ACCESS, refresh_token: REFRESH, token_type: 'bearer', expires_in: 900, user: student },
  });
  expect(await performLogin(student.email, PASSWORD)).toEqual({ ok: true });
  stopSync = startOutboxSession();
  await flush();
  fake.on('GET', `/diary/exercises/${DATE}`, { data: day });
  const layout = () => createElement(QueryClientProvider, { client }, createElement(Slot));
  const view = await renderRouter({ appDir: APP_DIR, overrides: { _layout: layout } }, { initialUrl: `/training/${DATE}` });
  await screen.findAllByRole('button', { name: 'Marcar todas as séries', includeHiddenElements: true });
  return view;
}

/** Concludes, fails (server 500 and 422), retries and sends, with `WEIGHT` typed as the load. */
async function runWorkoutFlow() {
  fake.on('POST', EXECUTE, { status: 500 }, { status: 422, data: { detail: [{ msg: `peso ${WEIGHT} inválido` }] } }, { data: {} }, { data: {} });
  await setLoad(1, 0, WEIGHT);
  await setLoad(2, 0, WEIGHT);
  expect(await concludeExercise(1)).toEqual({ ok: true }); // sent: 500, waits to retry
  await flush();
  expect(await concludeExercise(2)).toEqual({ ok: true }); // sent: 422, needs attention
  await flush();
  await waitFor(() => expect(screen.getAllByText('Precisa de atenção', { includeHiddenElements: true })).toHaveLength(1));
  expect(await retryExercise(2)).toBe(true); // sent: 200
  await flush();
  await act(async () => {
    await getOutbox().flushNow(5000); // exercise 1 again: 200
  });
  await flush();
  await waitFor(() => expect(screen.getAllByText('Salvo no servidor', { includeHiddenElements: true })).toHaveLength(2));
}

describe('TRAIN-38: console output', () => {
  it('the capture notices a secret written to any console method (self-check)', () => {
    for (const method of LOG_METHODS) console[method](`token ${REFRESH} ${WEIGHT}`);

    expect(logged).toHaveLength(LOG_METHODS.length);
    expect(leaked(logged.join('\n'))).toEqual([REFRESH, WEIGHT]);
  });

  it('concluding, failing, retrying and sending write no token, password or load text to the console', async () => {
    await signInAndOpen();
    await runWorkoutFlow();

    expect(fake.callsTo('POST', EXECUTE)).toHaveLength(4); // the whole flow really ran
    expect(leaked(logged.join('\n'))).toEqual([]);
  });
});

describe('TRAIN-38: error messages', () => {
  it.each([
    ['a 500', { status: 500 }],
    ['a 422 echoing the load', { status: 422, data: { detail: [{ msg: `peso ${WEIGHT} inválido` }] } }],
    ['a network failure', { networkError: true }],
    ['a timeout', { timeout: true }],
  ])('the error of a send that fails with %s carries no token, password or load text', async (_label, reply) => {
    fake.on('POST', '/auth/mobile/login', {
      data: { access_token: ACCESS, refresh_token: REFRESH, token_type: 'bearer', expires_in: 900, user: student },
    });
    expect(await performLogin(student.email, PASSWORD)).toEqual({ ok: true });
    fake.on('POST', EXECUTE, reply);
    const payload = { schedule_id: 10, exercise_id: 1, actual_weight: WEIGHT, sets_completed: 3, reps_completed: '10', notes: null };

    const error = await postExecution(payload).then(
      () => null,
      (caught: unknown) => caught,
    );

    expect(error).not.toBeNull();
    const text = `${String((error as Error).message)}\n${inspect(error, { depth: 8 })}`;
    expect(leaked(text, [...TOKENS_AND_PASSWORD])).toEqual([]);
    expect(leaked(String((error as Error).message), [WEIGHT])).toEqual([]);
  });
});

describe('TRAIN-38: routes and query keys', () => {
  it('the workout route carries only the date, and no query or mutation key holds a payload or token', async () => {
    const view = await signInAndOpen();
    await runWorkoutFlow();

    expect(view.getPathname()).toBe(`/training/${DATE}`);
    expect(view.getSearchParams()).toEqual({ date: DATE });
    expect(leaked(`${view.getPathnameWithParams()}`)).toEqual([]);

    const queryKeys = client.getQueryCache().getAll().map((query) => query.queryKey);
    expect(queryKeys.length).toBeGreaterThan(0);
    expect(queryKeys).toEqual([['exercises', DATE]]);
    const mutationKeys = client.getMutationCache().getAll().map((mutation) => mutation.options.mutationKey ?? null);
    expect(leaked(JSON.stringify([queryKeys, mutationKeys]))).toEqual([]);
  });
});

describe('TRAIN-38: what SQLite stores', () => {
  it('no row of any table holds an access token, a refresh token or the password, with items queued, failed and saved', async () => {
    await signInAndOpen();
    fake.on('POST', EXECUTE, { status: 500 });
    await setLoad(1, 0, WEIGHT);
    expect(await concludeExercise(1)).toEqual({ ok: true });
    await flush();

    const queued = await dumpDatabase();
    expect(queued).toContain('outbox'); // the dump covers the table that holds the queue
    expect(queued).toContain(WEIGHT); // the load itself is stored, as a draft and a queued request, on purpose
    expect(leaked(queued, TOKENS_AND_PASSWORD)).toEqual([]);

    fake.on('POST', EXECUTE, { data: {} });
    await act(async () => {
      await getOutbox().flushNow(5000);
    });
    await flush();

    expect(leaked(await dumpDatabase(), TOKENS_AND_PASSWORD)).toEqual([]);
  });
});
