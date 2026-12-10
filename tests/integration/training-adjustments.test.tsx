import { inspect } from 'util';

import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { router, Slot } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import { Alert, type AlertButton } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { formatBrDate, localIsoDate } from '@/features/training/domain/dates';
import { closeWorkout, concludeExercise, openWorkout } from '@/features/training/draft-store';
import { getOutbox, startOutboxSession } from '@/features/training/outbox';
import { apiClient } from '@/services/api/client';
import type { DayExercise, DayExercises } from '@/services/endpoints/diary';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import type { SqlParam } from '@/services/local-store/local-db';
import { migrate } from '@/services/local-store/migrations';
import { putResponse } from '@/services/local-store/response-cache-repo';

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
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'opened' })) }));

// The dates follow the device clock: the list shows "Hoje" and marks today's training from it.
const isoOn = (offsetDays: number) => {
  const now = new Date();
  return localIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays));
};
const TODAY = isoOn(0);
const TODAY_BR = formatBrDate(TODAY);
const OTHER = isoOn(3);
const OTHER_BR = formatBrDate(OTHER);
const ELSEWHERE = isoOn(-2);
const CYCLE_START = isoOn(-3);
const CYCLE_END = isoOn(30);
const EXECUTE = '/diary/exercise-executions';
const DAY_PATH = `/diary/exercises/${TODAY}`;

const YOUTUBE_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const YOUTUBE_URL_2 = 'https://youtu.be/AAAAAAAAAAA';
const OTHER_URL = 'https://example.com/clip-9f3a';
const INSECURE_URL = 'http://insecure.example/clip-7c1b';
const VIDEO_ADDRESSES = [YOUTUBE_URL, YOUTUBE_URL_2, OTHER_URL, INSECURE_URL];

const ACCESS = 'access.7.sig';
const REFRESH = 'refresh-7';
const SECRETS = [ACCESS, REFRESH, ...VIDEO_ADDRESSES];

const userA = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };

const LOG_METHODS = ['log', 'info', 'warn', 'error', 'debug'] as const;
let logged: string[];
let fake: FakeAdapter;
let client: QueryClient;
let stopSync: () => void;
let alertSpy: jest.SpyInstance;

const leaked = (text: string, secrets: string[] = SECRETS) => secrets.filter((secret) => text.includes(secret));
const expectCleanConsole = () => expect(leaked(logged.join('\n'))).toEqual([]);

type NetReading = { isConnected: boolean; isInternetReachable: boolean };
const netInfoAdd = NetInfo.addEventListener as unknown as jest.Mock;

async function setConnection(online: boolean) {
  const handler = netInfoAdd.mock.calls.at(-1)?.[0] as ((reading: NetReading) => void) | undefined;
  if (!handler) throw new Error('connectivity is not started');
  await act(async () => handler({ isConnected: online, isInternetReachable: online }));
}

async function flush(rounds = 300) {
  await act(async () => {
    for (let i = 0; i < rounds; i += 1) await Promise.resolve();
  });
}

// ---- A tiny stateful backend for the schedule endpoints; every other route goes to the fake adapter. ----

type Scheduled = { date: string; has_executions: boolean; completed?: boolean };
const server = {
  scheduled: [] as Scheduled[],
  deleteMode: 'ok' as 'ok' | 'conflict',
  holdDelete: null as Promise<void> | null,
  calls: [] as string[],
};
const serverCalls = (call: string) => server.calls.filter((entry) => entry === call);

async function respond(config: InternalAxiosRequestConfig, status: number, data: unknown): Promise<AxiosResponse> {
  const response = { status, statusText: '', data, headers: new AxiosHeaders(), config, request: {} };
  if (status >= 200 && status < 300) return response;
  throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, {}, response);
}

function installServer() {
  server.scheduled = [];
  server.deleteMode = 'ok';
  server.holdDelete = null;
  server.calls = [];
  apiClient.defaults.adapter = async (config) => {
    const method = (config.method ?? 'get').toUpperCase();
    const path = (config.url ?? '').split('?')[0];
    if (method === 'GET' && path === '/diary/calendar/cycle-trainings') {
      server.calls.push('GET cycle-trainings');
      return respond(config, 200, [
        {
          cycle_id: 3,
          cycle_name: 'Ciclo Força',
          start_date: CYCLE_START,
          end_date: CYCLE_END,
          trainings: [
            {
              template_id: 5,
              name: 'Treino A',
              level: 2,
              frequency: null,
              exercise_count: 3,
              scheduled_count: server.scheduled.length,
              scheduled_dates: server.scheduled.map((entry) => ({ ...entry })),
            },
          ],
        },
      ]);
    }
    if (method === 'GET' && path === '/diary/calendar/available-trainings') {
      server.calls.push('GET available-trainings');
      const date = (config.params as { date: string }).date;
      const scheduled = server.scheduled.some((entry) => entry.date === date);
      return respond(config, 200, {
        date,
        templates: [],
        scheduled_template_id: scheduled ? 5 : null,
        scheduled_cycle_id: scheduled ? 3 : null,
      });
    }
    if (method === 'POST' && path === '/diary/calendar/schedule') {
      server.calls.push('POST schedule');
      const body = JSON.parse(String(config.data)) as { training_date: string };
      server.scheduled.push({ date: body.training_date, has_executions: false, completed: false });
      return respond(config, 200, { schedule_id: 9, training_date: body.training_date });
    }
    const remove = /^\/diary\/calendar\/schedule\/(\d{4}-\d{2}-\d{2})$/.exec(path);
    if (method === 'DELETE' && remove) {
      server.calls.push('DELETE schedule');
      if (server.holdDelete) await server.holdDelete;
      if (server.deleteMode === 'conflict') {
        for (const entry of server.scheduled) if (entry.date === remove[1]) Object.assign(entry, { has_executions: true, completed: true });
        return respond(config, 409, { detail: 'has executions' });
      }
      server.scheduled = server.scheduled.filter((entry) => entry.date !== remove[1]);
      return respond(config, 200, {});
    }
    return fake.adapter(config);
  };
}

// ---- Fixtures ----

function exercise(id: number, order: number, urls: string[] | null = null): DayExercise {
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
    urls,
    order,
  };
}
const dayOf = (date: string, urls: Record<number, string[]> = {}): DayExercises => ({
  schedule_id: 10,
  training_type: 'Treino A',
  date,
  exercises: [exercise(1, 1, urls[1] ?? null), exercise(2, 2, urls[2] ?? null), exercise(3, 3, urls[3] ?? null)],
});

const rowCount = async (sql: string, params: SqlParam[] = []) => (await mockDb.first<{ total: number }>(sql, params))!.total;
const draftsOn = (userId: string, date: string) =>
  rowCount('SELECT COUNT(*) AS total FROM drafts WHERE user_id = ? AND workout_date = ?', [userId, date]);
const cacheRows = (userId: string, key: string) =>
  rowCount('SELECT COUNT(*) AS total FROM response_cache WHERE user_id = ? AND key = ?', [userId, key]);

async function seedLocalData(date: string, otherDate = ELSEWHERE) {
  const draft = (userId: string, exerciseId: number, workoutDate: string, concluded: number) =>
    upsertDraft(mockDb, userId, {
      schedule_id: 10,
      exercise_id: exerciseId,
      workout_date: workoutDate,
      loads: '["40"]',
      checked: '[false,false,false]',
      concluded_version: concluded,
      saved_version: concluded,
      dirty: 0,
      updated_at: 1,
    });
  await draft('7', 2, date, 0); // not concluded, on the removed date
  await draft('7', 1, otherDate, 1); // concluded, on another date
  await draft('8', 2, date, 0); // another user, same date
  for (const [userId, key] of [
    ['7', `exercises:${date}`],
    ['7', `exercises:${otherDate}`],
    ['8', `exercises:${date}`],
  ]) {
    await putResponse(mockDb, userId, key, dayOf(key.slice('exercises:'.length)), 1);
  }
}

async function openRoute(url: string) {
  function Layout() {
    return (
      <QueryClientProvider client={client}>
        <Slot />
      </QueryClientProvider>
    );
  }
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: url });
}

/** Taps "Remover agendamento" of `brDate` and returns what the confirmation dialog offered. */
async function askRemoval(brDate: string) {
  alertSpy.mockClear();
  await fireEvent.press(await screen.findByRole('button', { name: `Remover agendamento de ${brDate}` }));
  const [title, message, buttons] = alertSpy.mock.calls.at(-1) as [string, string, AlertButton[]];
  const confirm = async () => {
    await act(async () => {
      await buttons.find((button) => button.text === 'Remover')?.onPress?.();
    });
    await flush();
  };
  /** Taps "Remover" without waiting for the removal to end. */
  const tapConfirm = async () => {
    await act(async () => {
      void buttons.find((button) => button.text === 'Remover')?.onPress?.();
    });
  };
  return { title, message, labels: buttons.map((button) => button.text), confirm, tapConfirm };
}

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  logged = [];
  for (const method of LOG_METHODS) {
    jest.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(args.map((arg) => inspect(arg, { depth: 8 })).join(' '));
    });
  }
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
  fake = installFakeAdapter(apiClient, { maxCalls: 400 });
  installServer();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  closeWorkout();
  netInfoAdd.mockClear();
  sessionManager.store.setState(
    { status: 'authenticated', generation: 1, session: { accessToken: ACCESS, refreshToken: REFRESH, user: userA }, endReason: null },
    true,
  );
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

describe('console capture', () => {
  it('notices a token or a video address written to any console method (self-check)', () => {
    for (const method of LOG_METHODS) console[method](`token ${REFRESH} video ${OTHER_URL}`);

    expect(logged).toHaveLength(LOG_METHODS.length);
    expect(leaked(logged.join('\n'))).toEqual([REFRESH, OTHER_URL]);
  });
});

describe('UNSCH-03, UNSCH-04, UNSCH-06, UNSCH-08: schedule, remove, and the lists follow', () => {
  it('scheduling today shows the date and marks the training; removing it drops the date and the mark of the training list', async () => {
    await openRoute('/treinos');
    await fireEvent.press(await screen.findByRole('button', { name: 'Treino A, nível 2' }));
    await screen.findByText('Agendado 0 vezes');
    expect(screen.queryByText(/Agendado para/)).toBeNull();

    await fireEvent.press(screen.getByLabelText('Hoje'));
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));
    expect(await screen.findByText('Treino agendado.')).toBeTruthy();
    expect(await screen.findByText(`Agendado para ${TODAY_BR}`)).toBeTruthy();
    expect(screen.getByRole('button', { name: `Remover agendamento de ${TODAY_BR}` })).toBeTruthy();

    await act(async () => router.back());
    expect(await screen.findByRole('button', { name: /agendado para hoje/ })).toBeTruthy();

    // Today's card opens the workout (TRAIN-57), so the detail is reached by its route.
    await act(async () => router.push('/treinos/3/5'));
    const dialog = await askRemoval(TODAY_BR);
    expect(dialog.title).toBe('Remover agendamento?');
    expect(dialog.message).toBe(`O treino de ${TODAY_BR} deixa de estar agendado.`);
    expect(dialog.labels).toEqual(['Cancelar', 'Remover']);
    expect(serverCalls('DELETE schedule')).toHaveLength(0);
    await dialog.confirm();

    expect(serverCalls('DELETE schedule')).toHaveLength(1);
    expect(await screen.findByText('Agendamento removido.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(`Agendado para ${TODAY_BR}`)).toBeNull());
    expect(screen.getByText('Agendado 0 vezes')).toBeTruthy();

    await act(async () => router.back());
    await screen.findByRole('button', { name: 'Treino A, nível 2' });
    await waitFor(() => expect(screen.queryByRole('button', { name: /agendado para hoje/ })).toBeNull());
    expectCleanConsole();
  });
});

describe('UNSCH-08: the local copy goes only after the server confirms', () => {
  it('while the DELETE is unanswered nothing local is erased; after the 2xx the date loses its copy and unconcluded drafts, and nothing else', async () => {
    server.scheduled = [{ date: OTHER, has_executions: false, completed: false }];
    await seedLocalData(OTHER);
    const hold = Promise.withResolvers<void>();
    server.holdDelete = hold.promise;
    await openRoute('/treinos/3/5');
    const dialog = await askRemoval(OTHER_BR);

    await dialog.tapConfirm();
    await waitFor(() => expect(serverCalls('DELETE schedule')).toHaveLength(1));
    expect(await draftsOn('7', OTHER)).toBe(1);
    expect(await cacheRows('7', `exercises:${OTHER}`)).toBe(1);

    hold.resolve();
    await flush();

    expect(await screen.findByText('Agendamento removido.')).toBeTruthy();
    expect(await draftsOn('7', OTHER)).toBe(0);
    expect(await cacheRows('7', `exercises:${OTHER}`)).toBe(0);
    expect(await draftsOn('7', ELSEWHERE)).toBe(1); // concluded, another date
    expect(await cacheRows('7', `exercises:${ELSEWHERE}`)).toBe(1);
    expect(await draftsOn('8', OTHER)).toBe(1); // another user
    expect(await cacheRows('8', `exercises:${OTHER}`)).toBe(1);
    expectCleanConsole();
  });
});

describe('UNSCH-10: the server refuses with 409', () => {
  it('shows the spec message, reloads the list to "Treino concluído" and erases nothing local', async () => {
    server.scheduled = [{ date: OTHER, has_executions: false, completed: false }];
    server.deleteMode = 'conflict';
    await seedLocalData(OTHER);
    await openRoute('/treinos/3/5');
    const dialog = await askRemoval(OTHER_BR);
    const loadsBefore = serverCalls('GET cycle-trainings').length;

    await dialog.confirm();

    expect(serverCalls('DELETE schedule')).toHaveLength(1);
    expect(await screen.findByText('Este treino já tem cargas registradas e não pode ser desagendado.')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Treino concluído')).toBeTruthy());
    expect(serverCalls('GET cycle-trainings').length).toBeGreaterThan(loadsBefore);
    expect(screen.queryByRole('button', { name: `Remover agendamento de ${OTHER_BR}` })).toBeNull();
    expect(screen.getByText(`Agendado para ${OTHER_BR}`)).toBeTruthy();
    expect(await draftsOn('7', OTHER)).toBe(1);
    expect(await cacheRows('7', `exercises:${OTHER}`)).toBe(1);
    expect(await draftsOn('7', ELSEWHERE)).toBe(1);
    expect(await draftsOn('8', OTHER)).toBe(1);
    expectCleanConsole();
  });
});

describe('UNSCH-05: loads concluded on the device', () => {
  it('concluding an exercise of the date hides the button before sending, and a confirmation already open is refused without calling the server', async () => {
    server.scheduled = [{ date: OTHER, has_executions: false, completed: false }];
    fake.on('POST', EXECUTE, { networkError: true });
    await openRoute('/treinos/3/5');
    const dialog = await askRemoval(OTHER_BR); // the dialog opens while nothing is concluded

    const scheduleDay = dayOf(OTHER);
    await openWorkout({ userId: '7', scheduleId: scheduleDay.schedule_id, workoutDate: OTHER, exercises: scheduleDay.exercises });
    expect(await concludeExercise(1)).toEqual({ ok: true });
    await flush();

    // Concluded on the device, not delivered: the line says so and offers no removal.
    await waitFor(() => expect(screen.getByText('Treino iniciado. Não pode ser removido.')).toBeTruthy());
    expect(screen.queryByText('Treino concluído')).toBeNull();
    expect(screen.queryByRole('button', { name: `Remover agendamento de ${OTHER_BR}` })).toBeNull();
    expect(await rowCount("SELECT COUNT(*) AS total FROM outbox WHERE user_id = '7'")).toBe(1);

    await dialog.confirm();

    expect(screen.getByText('Este treino já tem cargas registradas e não pode ser desagendado.')).toBeTruthy();
    expect(serverCalls('DELETE schedule')).toHaveLength(0);
    expect(await draftsOn('7', OTHER)).toBe(1);
    expectCleanConsole();
  });
});

describe('VID-02, VID-03, VID-08, VID-09, VID-11: the video in the exercise card', () => {
  const urls = { 1: [YOUTUBE_URL, OTHER_URL, INSECURE_URL], 2: [YOUTUBE_URL_2] };

  async function openWorkoutWithVideos() {
    fake.on('GET', DAY_PATH, { data: dayOf(TODAY, urls) });
    await openRoute(`/training/${TODAY}`);
    await screen.findByText('Exercício 1 de 3');
  }

  it('a YouTube link plays in the embedded player and closes again; an https link outside YouTube opens externally; an http link has no button', async () => {
    await openWorkoutWithVideos();

    // The pager holds the three cards: exercise 1 has a YouTube link and one other https link, exercise 2 one YouTube link.
    expect(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Abrir vídeo', includeHiddenElements: true })).toHaveLength(1); // OTHER_URL; the http one has no button
    expect(screen.queryByTestId('youtube-player')).toBeNull();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })[0]);
    expect(screen.getByTestId('youtube-player').props.player.videoId).toBe('dQw4w9WgXcQ');
    expect(screen.getByRole('button', { name: 'Fechar vídeo' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })).toHaveLength(1); // only exercise 2 still offers it

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar vídeo' }));
    expect(screen.queryByTestId('youtube-player')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })).toHaveLength(2);

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir vídeo', includeHiddenElements: true }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(1);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(OTHER_URL);
    expect(screen.queryByTestId('youtube-player')).toBeNull();
    expectCleanConsole();
  });

  it('VID-11: opening the video, changing a load and closing the video keeps the load', async () => {
    await openWorkoutWithVideos();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })[0]);
    await fireEvent.changeText(screen.getAllByLabelText('Carga da série 1 (kg)')[0], '55');
    expect(screen.getAllByLabelText('Carga da série 1 (kg)')[0].props.value).toBe('55');
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar vídeo' }));

    expect(screen.queryByTestId('youtube-player')).toBeNull();
    expect(screen.getAllByLabelText('Carga da série 1 (kg)')[0].props.value).toBe('55');
    expectCleanConsole();
  });

  it('VID-04: the player closes when the exercise changes, and does not come back by itself', async () => {
    await openWorkoutWithVideos();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })[0]);
    expect(screen.getAllByTestId('youtube-player')).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Próximo' }));
    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
    expect(screen.queryByTestId('youtube-player')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.queryByTestId('youtube-player')).toBeNull();
    expectCleanConsole();
  });

  it('VID-06: offline, "Ver vídeo" shows "Vídeo precisa de internet." and loads no player', async () => {
    await openWorkoutWithVideos();
    await setConnection(false);

    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })[0]);

    expect(screen.getByText('Vídeo precisa de internet.')).toBeTruthy();
    expect(screen.queryByTestId('youtube-player')).toBeNull();
    expectCleanConsole();
  });

  it('VID-07: a player that fails offers "Abrir vídeo" for the address', async () => {
    await openWorkoutWithVideos();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })[0]);

    await act(async () => screen.getByTestId('youtube-player').props.player.emit('error', { code: 101, message: 'x' }));

    expect(screen.getByText('Não foi possível carregar o vídeo (código 101).')).toBeTruthy();
    expect(logged.filter((line) => line.includes('[video]'))).toEqual(["'[video] erro 101'"]);
    expect(screen.queryByTestId('youtube-player')).toBeNull();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Abrir vídeo', includeHiddenElements: true })[0]);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(YOUTUBE_URL);
    expectCleanConsole();
  });
});
