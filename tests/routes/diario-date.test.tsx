import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { AppApiError } from '@/services/api/errors';
import {
  getCalendarMonth,
  getDayExercises,
  getExecutions,
  type CalendarMonth,
  type DayExercises,
  type Execution,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

const APP_DIR = path.resolve(__dirname, '../../src/app');
const NOW = new Date(2026, 11, 4, 12, 0, 0);

let mockDb: TestDb;

jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn(), subscribe: () => () => undefined }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true, isOnline: () => true }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCalendarMonth: jest.fn(),
  getDayExercises: jest.fn(),
  getExecutions: jest.fn(),
}));

const getMonth = jest.mocked(getCalendarMonth);
const getDay = jest.mocked(getDayExercises);
const getExec = jest.mocked(getExecutions);

const baseExercise = {
  category: null,
  details: null,
  last_session_weight: null,
  last_session_date: null,
  planned_sets: 3,
  planned_reps: '10',
  urls: null,
};
const workout: DayExercises = {
  schedule_id: 10,
  training_type: 'Treino A',
  date: '2026-12-02',
  exercises: [
    { ...baseExercise, id: 2, exercise_name: 'Remada', weight: '77kg', order: 2 },
    { ...baseExercise, id: 1, exercise_name: 'Supino', weight: '88kg', order: 1 },
  ],
};
const executions: Execution[] = [{ exercise_id: 1, actual_weight: '40-45kg', sets_completed: 3 }];
const month: CalendarMonth = {
  days: [{ date: '2026-12-02', scheduled_training: 'Treino A', has_heart_rate_data: true, avg_hr: 132, max_hr: 171, intensity_zone: 'Zona 3', calories: 420 }],
};

// Stands in for the execution screen (its own tests are separate): shows the params it receives.
function TrainingStub() {
  return <Text testID="training-params">{JSON.stringify(useLocalSearchParams())}</Text>;
}

let client: QueryClient;
// A Stack like the real root layout: the day stays mounted under the training screen.
function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Stack screenOptions={{ headerShown: false }} />
    </QueryClientProvider>
  );
}

async function open(date: string) {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id: 7, name: 'Maria', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout, 'training/[date]': TrainingStub } }, { initialUrl: `/diario/${date}` });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  getMonth.mockReset();
  getDay.mockReset();
  getExec.mockReset();
  getMonth.mockResolvedValue(month);
  getDay.mockResolvedValue(workout);
  getExec.mockResolvedValue(executions);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  client.clear(); // drops gc and retry timers, so no worker keeps one alive
  jest.useRealTimers();
  mockDb.close();
});

describe('DIARY-14: invalid date', () => {
  it.each([['2026-13-45'], ['abc'], ['2026-02-30']])('"%s" shows "Data inválida." and calls no API', async (date) => {
    await open(date);

    expect(await screen.findByText('Data inválida.')).toBeTruthy();
    expect(getDay).not.toHaveBeenCalled();
    expect(getExec).not.toHaveBeenCalled();
    expect(getMonth).not.toHaveBeenCalled();
  });
});

describe('DIARY-15..23: the day', () => {
  it('shows the workout in order, registered load, no suggested weight, heart rate and "Abrir treino"', async () => {
    await open('2026-12-02');

    expect(await screen.findByText('quarta-feira, 2 de dezembro de 2026')).toBeTruthy();
    expect(await screen.findByText('Carga registrada: 40-45kg')).toBeTruthy();
    expect(screen.getByText('Treino A')).toBeTruthy();
    expect(screen.getByText('Sem carga registrada')).toBeTruthy();
    expect(screen.getAllByText(/^(Supino|Remada)$/).map((node) => node.props.children)).toEqual(['Supino', 'Remada']);
    expect(screen.queryByText('88kg', { exact: false })).toBeNull();
    expect(screen.queryByText('77kg', { exact: false })).toBeNull();
    expect(screen.getByText('FC média 132 bpm · máxima 171 bpm')).toBeTruthy();
    expect(screen.getByText('420 kcal')).toBeTruthy();
    expect(getExec).toHaveBeenCalledWith(10);
  });

  it('"Abrir treino" goes to training/<date> with the date as the only parameter, also for a past date', async () => {
    getDay.mockResolvedValue({ ...workout, date: '2025-01-05' });
    await open('2025-01-05');
    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir treino' }));

    expect(screen).toHavePathname('/training/2025-01-05');
    expect(JSON.parse(screen.getByTestId('training-params').props.children)).toEqual({ date: '2025-01-05' });
  });

  it('a 404 shows "Nenhum treino agendado para este dia." without the button', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await open('2026-12-02');

    expect(await screen.findByText('Nenhum treino agendado para este dia.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir treino' })).toBeNull();
    expect(await screen.findByText('FC média 132 bpm · máxima 171 bpm')).toBeTruthy();
  });
});

describe('DIARY-24, DIARY-25: failures', () => {
  it('failed loads list the exercises, warn, and never say "Sem carga registrada"', async () => {
    getExec.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await open('2026-12-02');

    expect(await screen.findByText('Não foi possível carregar as cargas registradas.')).toBeTruthy();
    expect(screen.getByText('Supino')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();

    getExec.mockResolvedValue(executions);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Carga registrada: 40-45kg')).toBeTruthy();
    expect(screen.queryByText('Não foi possível carregar as cargas registradas.')).toBeNull();
  });

  it('a day failure without a copy shows the error and retry', async () => {
    getDay.mockRejectedValueOnce(new AppApiError('http', { status: 400 }));
    await open('2026-12-02');

    expect(await screen.findByText('Não foi possível carregar o dia. Tente de novo.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Carga registrada: 40-45kg')).toBeTruthy();
  });
});

describe('DIARY-26: nothing sensitive in logs or error messages', () => {
  // An error whose own message carries a load and a token: the screen must show only its fixed copy.
  const leaky = () => Object.assign(new AppApiError('http', { status: 400 }), { message: 'carga 40-45kg a.b.c' });
  const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;

  it('no console call and no error text carries a load, a token or the password', async () => {
    const spies = methods.map((method) => jest.spyOn(console, method));
    getExec.mockRejectedValue(leaky());
    await open('2026-12-02');
    expect(await screen.findByText('Não foi possível carregar as cargas registradas.')).toBeTruthy();

    getExec.mockResolvedValue(executions);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    await screen.findByText('Carga registrada: 40-45kg');

    getExec.mockRejectedValue(leaky());
    await act(async () => {
      await client.invalidateQueries();
    });
    const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls.map((call) => call.map(String))));
    spies.forEach((spy) => spy.mockRestore());

    expect(logged).not.toMatch(/40-45|a\.b\.c|88kg|77kg/);
  });

  it('the error shown on screen does not contain the load text of the failure', async () => {
    getExec.mockRejectedValue(leaky());
    await open('2026-12-02');
    await screen.findByText('Não foi possível carregar as cargas registradas.');

    expect(JSON.stringify(screen.toJSON())).not.toMatch(/40-45|a\.b\.c/);
  });
});

describe('Voltar on the day screen', () => {
  it('goes back when there is history', async () => {
    await open('2026-12-02');
    const button = await screen.findByRole('button', { name: 'Voltar' });
    jest.spyOn(router, 'canGoBack').mockReturnValue(true);
    const back = jest.spyOn(router, 'back').mockImplementation(() => undefined);
    const replace = jest.spyOn(router, 'replace').mockImplementation(() => undefined);
    await fireEvent.press(button);

    expect(back).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('replaces with /diario when there is no history', async () => {
    await open('2026-12-02');
    const button = await screen.findByRole('button', { name: 'Voltar' });
    jest.spyOn(router, 'canGoBack').mockReturnValue(false);
    const back = jest.spyOn(router, 'back').mockImplementation(() => undefined);
    const replace = jest.spyOn(router, 'replace').mockImplementation(() => undefined);
    await fireEvent.press(button);

    expect(replace).toHaveBeenCalledWith('/diario');
    expect(back).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});

describe('DIARY-26, edge: coming back from the training reloads the day', () => {
  it('loads the day, goes to training/<date>, comes back and loads it again with the new load', async () => {
    await open('2026-12-02');
    await screen.findByText('Carga registrada: 40-45kg');
    expect(getDay).toHaveBeenCalledTimes(1);
    expect(getExec).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir treino' }));
    expect(screen).toHavePathname('/training/2026-12-02');
    expect(getDay).toHaveBeenCalledTimes(1);

    getExec.mockResolvedValue([...executions, { exercise_id: 2, actual_weight: '60kg', sets_completed: 4 }]);
    await act(async () => router.back());

    await waitFor(() => expect(getDay).toHaveBeenCalledTimes(2));
    expect(screen).toHavePathname('/diario/2026-12-02');
    expect(await screen.findByText('Carga registrada: 60kg')).toBeTruthy();
  });

  it('the mount does not load twice', async () => {
    await open('2026-12-02');
    await screen.findByText('Carga registrada: 40-45kg');

    expect(getDay).toHaveBeenCalledTimes(1);
    expect(getExec).toHaveBeenCalledTimes(1);
  });

  it('the route params and the query keys carry only the date: no token, no load', async () => {
    await open('2026-12-02');
    await screen.findByText('Carga registrada: 40-45kg');

    expect(screen).toHavePathname('/diario/2026-12-02');
    const keys = JSON.stringify(client.getQueryCache().getAll().map((query) => query.queryKey));
    expect(keys).not.toMatch(/a\.b\.c|40-45|88kg|77kg/);
  });
});
