import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, Text } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { isOnline, useIsOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import {
  getCalendarMonth,
  getCycleTrainings,
  getDayExercises,
  getExecutions,
  scheduleTraining,
  unscheduleTraining,
  type CalendarMonth,
  type CycleTrainings,
  type DayExercises,
} from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

const APP_DIR = path.resolve(__dirname, '../../src/app');
// Local noon, so the local calendar date is 2026-12-04 in any time zone.
const NOW = new Date(2026, 11, 4, 12, 0, 0);

let mockDb: TestDb;

jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn(), subscribe: () => () => undefined }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: jest.fn(() => true), isOnline: jest.fn(() => true) }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCalendarMonth: jest.fn(),
  getCycleTrainings: jest.fn(),
  getDayExercises: jest.fn(),
  getExecutions: jest.fn(),
  scheduleTraining: jest.fn(),
  unscheduleTraining: jest.fn(),
}));

const getMonth = jest.mocked(getCalendarMonth);
const getCycles = jest.mocked(getCycleTrainings);
const getDay = jest.mocked(getDayExercises);
const getExec = jest.mocked(getExecutions);
const schedule = jest.mocked(scheduleTraining);
const unschedule = jest.mocked(unscheduleTraining);

const trainingA = { template_id: 5, name: 'Treino A', level: 1, frequency: null, exercise_count: 1, scheduled_count: 0 };
const cycles = (dates: { date: string; has_executions: boolean; completed?: boolean }[] = []): CycleTrainings => [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo 1',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [{ ...trainingA, scheduled_dates: dates }],
  },
];
const workout = (date: string): DayExercises => ({
  schedule_id: 10,
  training_type: 'Treino A',
  date,
  exercises: [
    {
      id: 1,
      exercise_name: 'Supino',
      weight: '20kg',
      order: 1,
      category: null,
      details: null,
      last_session_weight: null,
      last_session_date: null,
      planned_sets: 3,
      planned_reps: '10',
      urls: null,
    },
  ],
});
const month: CalendarMonth = { days: [] };

function DayStub() {
  return <Text testID="day-params">{JSON.stringify(useLocalSearchParams())}</Text>;
}
function TrainingStub() {
  return <Text testID="training-params">{JSON.stringify(useLocalSearchParams())}</Text>;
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
  await renderRouter(
    { appDir: APP_DIR, overrides: { _layout: Layout, '(tabs)/(treinos)/diario/[date]': DayStub, 'training/[date]': TrainingStub } },
    { initialUrl: '/diario' },
  );
  await screen.findByText('Toque num dia livre para agendar.');
}

const tap = async (day: number) =>
  fireEvent.press(await screen.findByRole('button', { name: new RegExp(`, ${day} de dezembro de 2026`) }));
const none = () => getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
const choice = () => screen.findByRole('button', { name: /^Treino A, / });
const scheduleIt = async () => {
  schedule.mockImplementation(async () => {
    getDay.mockResolvedValue(workout('2026-12-10'));
    return { schedule_id: 10, training_date: '2026-12-10' };
  });
  await tap(10);
  await fireEvent.press(await choice());
};

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  jest.mocked(useIsOnline).mockReturnValue(true);
  jest.mocked(isOnline).mockReturnValue(true);
  for (const mock of [getMonth, getCycles, getDay, getExec, schedule, unschedule]) mock.mockReset();
  getMonth.mockResolvedValue(month);
  getCycles.mockResolvedValue(cycles());
  getExec.mockResolvedValue([]);
  none();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  client.clear(); // drops gc and retry timers, so no worker keeps one alive
  jest.useRealTimers();
  mockDb.close();
});

describe('UXS-19: the sheet of a day', () => {
  it('today or ahead and empty: the trainings, each one a tap away', async () => {
    await open();
    await tap(10);

    expect(await screen.findByText('quinta-feira, 10 de dezembro de 2026')).toBeTruthy();
    expect(await choice()).toBeTruthy();
    expect(screen.getByText('Toque no treino para agendar.')).toBeTruthy();
  });

  it('past and empty: "Nenhum treino neste dia.", without the list', async () => {
    await open();
    await tap(1);

    expect(await screen.findByText('Nenhum treino neste dia.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Treino A, / })).toBeNull();
  });

  it('UXS-38: a day outside every active cycle says so, without the list', async () => {
    getCycles.mockResolvedValue([]);
    await open();
    await tap(10);

    expect(await screen.findByText('Nenhum ciclo ativo neste dia.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Treino A, / })).toBeNull();
  });

  it('scheduled for today: "Começar treino" opens the execution', async () => {
    getDay.mockResolvedValue(workout('2026-12-04'));
    getCycles.mockResolvedValue(cycles([{ date: '2026-12-04', has_executions: false, completed: false }]));
    await open();
    await tap(4);

    await fireEvent.press(await screen.findByRole('button', { name: 'Começar treino' }));

    expect(screen).toHavePathname('/training/2026-12-04');
  });

  it('scheduled ahead: "Abrir treino" and "Remover agendamento", which asks first', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    getDay.mockResolvedValue(workout('2026-12-10'));
    getCycles.mockResolvedValue(cycles([{ date: '2026-12-10', has_executions: false, completed: false }]));
    await open();
    await tap(10);

    expect(await screen.findByRole('button', { name: 'Abrir treino' })).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'Remover agendamento' }));

    expect(alert).toHaveBeenCalledWith('Remover agendamento?', expect.stringContaining('Treino A'), expect.anything(), expect.anything());
    expect(unschedule).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it('concluded: "Ver cargas e detalhes" opens the day', async () => {
    getDay.mockResolvedValue(workout('2026-12-02'));
    getExec.mockResolvedValue([{ exercise_id: 1, actual_weight: '20kg', sets_completed: 3 }]);
    getCycles.mockResolvedValue(cycles([{ date: '2026-12-02', has_executions: true, completed: true }]));
    await open();
    await tap(2);

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver cargas e detalhes' }));

    expect(screen).toHavePathname('/diario/2026-12-02');
    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
  });
});

describe('UXS-20, UXS-37: the notice after one tap', () => {
  it('closes the sheet and says the training and the day, with "Desfazer"', async () => {
    await open();
    await scheduleIt();

    expect(await screen.findByText('Treino A: 10/12.')).toBeTruthy();
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeTruthy();
  });

  it('"Desfazer" removes the schedule of that date on the server and says so', async () => {
    unschedule.mockResolvedValue(undefined);
    await open();
    await scheduleIt();

    await fireEvent.press(await screen.findByRole('button', { name: 'Desfazer' }));

    expect(await screen.findByText('Agendamento desfeito.')).toBeTruthy();
    expect(unschedule).toHaveBeenCalledWith('2026-12-10');
    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull();
  });

  it('offline: says why and removes nothing', async () => {
    await open();
    await scheduleIt();
    jest.mocked(isOnline).mockReturnValue(false);

    await fireEvent.press(await screen.findByRole('button', { name: 'Desfazer' }));

    expect(await screen.findByText('Remover precisa de internet.')).toBeTruthy();
    expect(unschedule).not.toHaveBeenCalled();
  });

  it('refused because the date has loads: says so and keeps what is recorded', async () => {
    unschedule.mockRejectedValue(new AppApiError('http', { status: 409 }));
    await open();
    await scheduleIt();

    await fireEvent.press(await screen.findByRole('button', { name: 'Desfazer' }));

    expect(await screen.findByText('Este treino já tem cargas registradas e não pode ser desagendado.')).toBeTruthy();
    expect(unschedule).toHaveBeenCalledTimes(1);
  });

  it('leaves with the next action', async () => {
    await open();
    await scheduleIt();
    await screen.findByTestId('undo-toast');

    await act(async () => undefined);
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));

    await waitFor(() => expect(screen.queryByTestId('undo-toast')).toBeNull());
  });
});
