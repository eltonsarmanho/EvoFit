import { autoSyncGarmin } from '@/features/garmin/use-garmin-auto-sync';
import { autoSyncPolar } from '@/features/profile/polar';
import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, router, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, AppState, Text, type AppStateStatus } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { AppApiError } from '@/services/api/errors';
import { getProfile } from '@/services/endpoints/profile';
import {
  getCalendarMonth,
  getCycleTrainings,
  getDayExercises,
  getExecutions,
  type CalendarMonth,
  type CycleTrainings,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';
import { putResponse } from '@/services/local-store/response-cache-repo';

import { shownTitles } from '../support/stack-header';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

const APP_DIR = path.resolve(__dirname, '../../src/app');
// Local noon of Friday 2026-12-04: the week runs from Sunday 11/29 to Saturday 12/05, across two months.
const NOW = new Date(2026, 11, 4, 12, 0, 0);

let mockDb: TestDb;
let mockOnline = true;

jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn(), autoSyncGarmin: jest.fn() }));
jest.mock('@/features/profile/polar', () => ({ ...jest.requireActual('@/features/profile/polar'), autoSyncPolar: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn(), subscribe: () => () => undefined }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCalendarMonth: jest.fn(),
  getCycleTrainings: jest.fn(),
  getDayExercises: jest.fn(),
  getExecutions: jest.fn(),
}));

const getMonth = jest.mocked(getCalendarMonth);
const getCycles = jest.mocked(getCycleTrainings);

const december: CalendarMonth = {
  days: [
    { date: '2026-12-02', scheduled_training: 'Treino A' },
    { date: '2026-12-04', scheduled_training: 'Treino B' },
    { date: '2026-12-05', scheduled_training: 'Treino A' },
  ],
};
const november: CalendarMonth = { days: [{ date: '2026-11-30', scheduled_training: 'Treino A' }] };

function cyclesWith(todayDone: boolean): CycleTrainings {
  return [
    {
      cycle_id: 3,
      cycle_name: 'Ciclo Força',
      start_date: '2026-11-01',
      end_date: '2026-12-31',
      trainings: [
        {
          template_id: 5,
          name: 'Treino A',
          level: 2,
          frequency: null,
          exercise_count: 8,
          scheduled_count: 4,
          scheduled_dates: [
            { date: '2026-11-30', has_executions: true, completed: true },
            { date: '2026-12-02', has_executions: true, completed: true },
            { date: '2026-12-05', has_executions: false, completed: false },
            { date: '2026-12-09', has_executions: false, completed: false },
          ],
        },
        {
          template_id: 6,
          name: 'Treino B',
          level: 2,
          frequency: null,
          exercise_count: 6,
          scheduled_count: 1,
          scheduled_dates: [{ date: '2026-12-04', has_executions: todayDone, completed: todayDone }],
        },
      ],
    },
  ];
}

// Stand in for the screens the Início opens (their own tests are separate): they show the params they receive.
function ParamsStub() {
  return <Text testID="params">{JSON.stringify(useLocalSearchParams())}</Text>;
}
function TreinosStub() {
  return <Text>Lista de treinos</Text>;
}

let client: QueryClient;
function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

async function open(initialUrl = '/') {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id: 7, name: 'Maria da Silva', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
  return renderRouter(
    {
      appDir: APP_DIR,
      overrides: { _layout: Layout, 'training/[date]': ParamsStub, '(tabs)/(treinos)/diario/[date]': ParamsStub, '(tabs)/(treinos)/treinos/index': TreinosStub },
    },
    { initialUrl },
  );
}

function monthByArgs(year: number, month: number): Promise<CalendarMonth> {
  if (year === 2026 && month === 12) return Promise.resolve(december);
  if (year === 2026 && month === 11) return Promise.resolve(november);
  return Promise.reject(new AppApiError('http', { status: 404 }));
}

jest.mock('@/services/endpoints/profile', () => ({
  ...jest.requireActual('@/services/endpoints/profile'),
  getProfile: jest.fn(() => new Promise(() => undefined)),
}));

jest.mock('@/services/endpoints/polar', () => ({ getPolarState: jest.fn(() => new Promise(() => undefined)) }));

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockOnline = true;
  getMonth.mockReset();
  getCycles.mockReset();
  jest.mocked(getDayExercises).mockReset();
  jest.mocked(getExecutions).mockReset();
  getMonth.mockImplementation(monthByArgs);
  getCycles.mockResolvedValue(cyclesWith(false));
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  client.clear(); // drops gc and retry timers, so no worker keeps one alive
  jest.restoreAllMocks();
  jest.useRealTimers();
  mockDb.close();
});

describe('HOME-02, HOME-08, HOME-12, HOME-17, HOME-19: the Início', () => {
  it('shows the greeting, the workout of today, the week and the recent workouts, with no bar and no workout reads', async () => {
    await open();

    expect(await screen.findByRole('button', { name: 'Começar treino' })).toBeTruthy();
    expect(screen.getByText('Olá, Maria!')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Treino de hoje' })).toBeTruthy();
    expect(screen.getByText('Treino B')).toBeTruthy();
    expect(await screen.findByText('2 de 4 treinos')).toBeTruthy();
    expect(screen.getByLabelText(/^sexta-feira, 4 de dezembro: hoje, /)).toBeTruthy();
    expect(screen.getByLabelText('segunda-feira, 30 de novembro: treino concluído')).toBeTruthy();
    expect(screen.getByLabelText('sábado, 5 de dezembro: treino agendado')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'quarta-feira, 2 de dezembro, Treino A' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'segunda-feira, 30 de novembro, Treino A' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull(); // PROF-07
    expect(shownTitles()).toEqual([]); // NAV-04: the Início has no bar
    expect(getMonth).toHaveBeenCalledWith(2026, 11);
    expect(getMonth).toHaveBeenCalledWith(2026, 12);
    expect(getDayExercises).not.toHaveBeenCalled();
    expect(getExecutions).not.toHaveBeenCalled();
  });

  it('"Começar treino" opens training/2026-12-04', async () => {
    await open();

    await fireEvent.press(await screen.findByRole('button', { name: 'Começar treino' }));

    expect(screen).toHavePathname('/training/2026-12-04');
    expect(JSON.parse(screen.getByTestId('params').props.children)).toEqual({ date: '2026-12-04' });
  });

  it('a recent workout opens diario/<its date>', async () => {
    await open();

    await fireEvent.press(await screen.findByRole('button', { name: 'quarta-feira, 2 de dezembro, Treino A' }));

    expect(screen).toHavePathname('/diario/2026-12-02');
    expect(JSON.parse(screen.getByTestId('params').props.children)).toEqual({ date: '2026-12-02' });
  });

  it('"Sair" is in the Perfil tab and asks "Sair da conta?" through the sign-out gate (PROF-07)', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open();
    await act(async () => router.push('/perfil'));

    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
    expect(alert.mock.calls[0][0]).toBe('Sair da conta?');
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });
});

describe('HOME-03, HOME-04: concluded and rest', () => {
  it('a workout concluded today shows "Treino de hoje concluído" and "Ver no Diário" to diario/2026-12-04', async () => {
    getCycles.mockResolvedValue(cyclesWith(true));
    await open();

    expect(await screen.findByText('Treino de hoje concluído')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Começar treino' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver no Diário' }));

    expect(screen).toHavePathname('/diario/2026-12-04');
  });

  it('a day with no training shows rest, the next workout and "Ver treinos" to the Treinos tab', async () => {
    getMonth.mockImplementation((year, month) =>
      Promise.resolve(month === 11 ? november : { days: [{ date: '2026-12-02', scheduled_training: 'Treino A' }, { date: '2026-12-05', scheduled_training: 'Treino A' }] }),
    );
    await open();

    expect(await screen.findByText('Hoje é dia de descanso.')).toBeTruthy();
    expect(screen.getByText('Próximo treino: sábado, 5 de dezembro · Treino A')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver treinos' }));

    expect(screen).toHavePathname('/treinos');
    expect(screen.getByText('Lista de treinos')).toBeTruthy();
  });
});

describe('HOME-14: offline and stored copies', () => {
  it('reads the stored copy, shows "Atualizado há" once and the offline banner, and both go away after a reload', async () => {
    mockOnline = false;
    await putResponse(mockDb, '7', 'calendar:2026-12', december, NOW.getTime() - 5 * 60_000);
    await putResponse(mockDb, '7', 'calendar:2026-11', november, NOW.getTime() - 5 * 60_000);
    await putResponse(mockDb, '7', 'cycle-trainings', cyclesWith(false), NOW.getTime() - 5 * 60_000);
    getMonth.mockRejectedValue(new AppApiError('network'));
    getCycles.mockRejectedValue(new AppApiError('network'));
    await open();

    expect(await screen.findByText('Atualizado há 5 min')).toBeTruthy();
    expect(screen.getAllByText('Atualizado há 5 min')).toHaveLength(1);
    expect(screen.getByText(/^Sem conexão\. Seus registros/)).toBeTruthy();
    expect(screen.getByText('Treino B')).toBeTruthy();

    mockOnline = true;
    getMonth.mockImplementation(monthByArgs);
    getCycles.mockResolvedValue(cyclesWith(false));
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull());
    expect(screen.queryByText(/^Sem conexão/)).toBeNull();
  });

  it('online with fresh data shows neither the label nor the banner', async () => {
    await open();
    await screen.findByText('2 de 4 treinos');

    expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();
    expect(screen.queryByText(/^Sem conexão/)).toBeNull();
  });
});

describe('HOME-20: the responsible trainer', () => {
  const profile = {
    name: 'Maria Souza',
    email: 'maria@example.com',
    birthdate: null,
    gender: null,
    height: null,
    weight: null,
  };
  const read = jest.mocked(getProfile);
  afterEach(() => read.mockImplementation(() => new Promise(() => undefined)));

  it('shows the name under the greeting', async () => {
    read.mockResolvedValue({ ...profile, trainer_name: 'Carla Nunes' });
    await open();

    expect(await screen.findByText('Professor responsável: Carla Nunes')).toBeTruthy();
  });

  it.each([
    ['the student has no trainer', { trainer_name: null }],
    ['the server does not tell', {}],
    ['the name is blank', { trainer_name: '  ' }],
  ])('shows no line when %s', async (_name, extra) => {
    read.mockClear();
    read.mockResolvedValue({ ...profile, ...extra });
    await open();
    await screen.findByText('2 de 4 treinos');
    await waitFor(() => expect(read).toHaveBeenCalled());

    expect(screen.queryByText(/Professor responsável/)).toBeNull();
  });

  it('reads the name again on pull to refresh', async () => {
    read.mockResolvedValue({ ...profile, trainer_name: 'Carla Nunes' });
    await open();
    await screen.findByText('Professor responsável: Carla Nunes');
    read.mockResolvedValue({ ...profile, trainer_name: 'Bruno Reis' });

    await act(async () => screen.getByTestId('home-scroll').props.refreshControl.props.onRefresh());

    expect(await screen.findByText('Professor responsável: Bruno Reis')).toBeTruthy();
  });
});

describe('HOME-15: pull to refresh', () => {
  it('reloads both months of the week and the cycles, shows the indicator while it runs and clears it after', async () => {
    await open();
    await screen.findByText('2 de 4 treinos');
    getMonth.mockClear();
    getCycles.mockClear();
    let release!: () => void;
    getCycles.mockReturnValue(new Promise((resolve) => (release = () => resolve(cyclesWith(false)))));
    const control = () => screen.getByTestId('home-scroll').props.refreshControl;

    await act(async () => control().props.onRefresh());

    expect(control().props.refreshing).toBe(true);
    await act(async () => release());
    await waitFor(() => expect(control().props.refreshing).toBe(false));
    expect(getMonth.mock.calls.map(([, month]) => month).sort()).toEqual([11, 12]);
    expect(getCycles).toHaveBeenCalledTimes(1);
  });

  it('asks both watches to sync now, without waiting for them (HOME-21)', async () => {
    await open();
    await screen.findByText('2 de 4 treinos');
    jest.mocked(autoSyncGarmin).mockReturnValue(new Promise(() => undefined));
    const control = () => screen.getByTestId('home-scroll').props.refreshControl;

    await act(async () => control().props.onRefresh());

    await waitFor(() => expect(control().props.refreshing).toBe(false));
    expect(autoSyncGarmin).toHaveBeenCalledWith(expect.any(String), true);
    expect(autoSyncPolar).toHaveBeenCalledWith(expect.any(String), true);
  });

  it('clears the indicator when the reload fails', async () => {
    await open();
    await screen.findByText('2 de 4 treinos');
    getMonth.mockRejectedValue(new AppApiError('http', { status: 403 }));
    getCycles.mockRejectedValue(new AppApiError('http', { status: 403 }));
    const control = () => screen.getByTestId('home-scroll').props.refreshControl;

    await act(async () => control().props.onRefresh());

    await waitFor(() => expect(control().props.refreshing).toBe(false));
  });
});

describe('HARD-07: "Atualizar" for the screen reader', () => {
  it('on the greeting reloads what pulling reloads', async () => {
    await open();
    await screen.findByText('2 de 4 treinos');
    getCycles.mockClear();

    await act(async () => void fireEvent(screen.getByRole('header', { name: /^Olá/ }), 'accessibilityAction'));

    await waitFor(() => expect(getCycles).toHaveBeenCalledTimes(1));
  });
});

describe('HOME-16: focus and the clock', () => {
  it('coming back to the tab reloads cycle-trainings and the month of today, not the other month', async () => {
    await open();
    await screen.findByText('2 de 4 treinos');
    expect(getCycles).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'quarta-feira, 2 de dezembro, Treino A' }));
    expect(screen).toHavePathname('/diario/2026-12-02');
    getMonth.mockClear();

    await act(async () => router.back());

    await waitFor(() => expect(getCycles).toHaveBeenCalledTimes(2));
    expect(screen).toHavePathname('/');
    await waitFor(() => expect(getMonth.mock.calls).toEqual([[2026, 12]]));
  });

  it('returning to the foreground on another day shows that day and its week', async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: () => undefined };
    });
    await open();
    expect(await screen.findByText('Treino B')).toBeTruthy();

    jest.setSystemTime(new Date(2026, 11, 5, 8, 0, 0));
    await act(async () => listeners.forEach((listener) => listener('active')));

    expect(await screen.findByLabelText(/^sábado, 5 de dezembro: hoje, /)).toBeTruthy();
    expect(screen.getAllByText('Treino A')).toHaveLength(3); // the card of today and the two recent workouts
    expect(screen.queryByText('Treino B')).toBeNull();
    expect(screen.getByRole('button', { name: 'Começar treino' })).toBeTruthy();
  });
});

describe('HOME-05, HOME-10: failures', () => {
  it('HOME-05: while the cycles are pending the card shows no workout action and no rest', async () => {
    getCycles.mockReturnValue(new Promise(() => undefined));
    await open();

    await screen.findByText('Olá, Maria!');
    await waitFor(() => expect(getCycles).toHaveBeenCalled());
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(screen.queryByText('Começar treino')).toBeNull();
    expect(screen.queryByText(/descanso|concluído|agendados/)).toBeNull();
  });

  it('without a stored copy shows both errors, each with "Tentar de novo", and no day claim', async () => {
    getMonth.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await open();

    expect(await screen.findByText('Não foi possível carregar o treino de hoje.')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar a semana.')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(2);
    expect(screen.queryByText(/descanso|concluído/)).toBeNull();
  });
});
