import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, Text } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { useIsOnline } from '@/features/training/connectivity';
import { exercisesCacheKey } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import {
  getCalendarMonth,
  getCycleTrainings,
  getDayExercises,
  getExecutions,
  unscheduleTraining,
  type CalendarMonth,
  type CycleTrainings,
  type DayExercises,
  type Execution,
} from '@/services/endpoints/diary';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { putResponse } from '@/services/local-store/response-cache-repo';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { hiddenHeaderTitles, safeAreaEdges, shownHeaders, shownTitles } from '../support/stack-header';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

const APP_DIR = path.resolve(__dirname, '../../src/app');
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
  getDayExercises: jest.fn(),
  getExecutions: jest.fn(),
  getCycleTrainings: jest.fn(),
  unscheduleTraining: jest.fn(),
}));

const getMonth = jest.mocked(getCalendarMonth);
const getDay = jest.mocked(getDayExercises);
const getExec = jest.mocked(getExecutions);
const getCycles = jest.mocked(getCycleTrainings);
const unschedule = jest.mocked(unscheduleTraining);
const online = jest.mocked(useIsOnline);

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

function cyclesOf(scheduled: { date: string; has_executions: boolean; completed?: boolean }[] | undefined): CycleTrainings {
  return [
    {
      cycle_id: 3,
      cycle_name: 'Ciclo 1',
      start_date: '2026-12-01',
      end_date: '2026-12-31',
      trainings: [{ template_id: 5, name: 'Treino A', level: 1, frequency: null, exercise_count: 2, scheduled_count: 1, scheduled_dates: scheduled }],
    },
  ] as CycleTrainings;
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

async function open(date: string, initialUrl = `/diario/${date}`) {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id: 7, name: 'Maria', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout, 'training/[date]': TrainingStub } }, { initialUrl });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  getMonth.mockReset();
  getDay.mockReset();
  getExec.mockReset();
  getCycles.mockReset();
  unschedule.mockReset();
  online.mockReturnValue(true);
  getCycles.mockResolvedValue(cyclesOf(undefined));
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
  it('shows the workout in order, registered load, no suggested weight, heart rate and "Iniciar treino"', async () => {
    await open('2026-12-02');

    expect(await screen.findByText('quarta-feira, 2 de dezembro de 2026')).toBeTruthy();
    expect(await screen.findByText('Carga registrada: 40-45kg')).toBeTruthy();
    expect(screen.getByText('Treino A')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();
    expect(screen.getAllByText(/^(Supino|Remada)$/).map((node) => node.props.children)).toEqual(['Supino', 'Remada']);
    expect(screen.queryByText('88kg', { exact: false })).toBeNull();
    expect(screen.queryByText('77kg', { exact: false })).toBeNull();
    expect(screen.getByText('FC média 132 bpm · máxima 171 bpm')).toBeTruthy();
    expect(screen.getByText('420 kcal')).toBeTruthy();
    expect(getExec).toHaveBeenCalledWith(10);
  });

  it('"Iniciar treino" goes to training/<date> with the date as the only parameter, also for a past date', async () => {
    getDay.mockResolvedValue({ ...workout, date: '2025-01-05' });
    await open('2025-01-05');
    await fireEvent.press(await screen.findByRole('button', { name: 'Iniciar treino' }));

    expect(screen).toHavePathname('/training/2025-01-05');
    expect(JSON.parse(screen.getByTestId('training-params').props.children)).toEqual({ date: '2025-01-05' });
  });

  it.each([
    ['done', { actual_weight: '40kg', sets_completed: 3 }],
    ['skipped', { actual_weight: '', sets_completed: 0, status: 'skipped' }],
  ])('a day with every exercise recorded, the last one %s, says "Abrir treino"', async (_name, last) => {
    getExec.mockResolvedValue([
      { exercise_id: workout.exercises[0].id, actual_weight: '40kg', sets_completed: 3 },
      { exercise_id: workout.exercises[1].id, ...last },
    ]);
    await open('2026-12-02');

    expect(await screen.findByRole('button', { name: 'Abrir treino' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Iniciar treino' })).toBeNull();
  });

  it('a 404 shows "Nenhum treino agendado para este dia." without the button', async () => {
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await open('2026-12-02');

    expect(await screen.findByText('Nenhum treino agendado para este dia.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Iniciar treino' })).toBeNull();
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

describe('DUNS-17: the calendar loses the mark after removing', () => {
  const DATE = '2026-12-02';
  const CELL = /quarta-feira, 2 de dezembro de 2026/;
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    getExec.mockResolvedValue([]);
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
  });
  afterEach(() => alertSpy.mockRestore());

  it('back on the calendar the date has no dot and its label has no training name', async () => {
    let removed = false;
    getMonth.mockImplementation(async () => ({ days: [{ date: DATE, scheduled_training: removed ? null : 'Treino A' }] }));
    unschedule.mockImplementation(async () => {
      removed = true;
    });
    await open(DATE, '/diario');
    const cell = () => screen.getByRole('button', { name: CELL });
    await waitFor(() => expect(cell().props.accessibilityLabel).toContain('Treino A'));
    expect(screen.getAllByTestId('day-dot')).toHaveLength(1);

    await act(async () => router.push(`/diario/${DATE}`));
    await fireEvent.press(await screen.findByRole('button', { name: 'Remover agendamento' }));
    const buttons = alertSpy.mock.calls[0][2] as { onPress?: () => void }[];
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await act(async () => buttons[1].onPress?.());
    await screen.findByText('Agendamento removido.');
    await act(async () => router.back());

    await waitFor(() => expect(screen).toHavePathname('/diario'));
    await waitFor(() => expect(cell().props.accessibilityLabel).not.toContain('Treino A'));
    expect(screen.queryAllByTestId('day-dot')).toHaveLength(0);
  });
});

describe('DUNS-20: executions read from the network whose reload then fails', () => {
  it('takes the removal button away and says the loads could not be confirmed', async () => {
    getCycles.mockResolvedValue(cyclesOf([{ date: '2026-12-02', has_executions: false, completed: false }]));
    getExec.mockResolvedValue([]);
    await open('2026-12-02');
    expect(await screen.findByRole('button', { name: 'Remover agendamento' })).toBeTruthy();

    getExec.mockRejectedValue(new AppApiError('http', { status: 403 }));
    await act(async () => {
      await client.refetchQueries();
    });

    expect(
      await screen.findByText('Não foi possível confirmar as cargas do dia. Tente de novo mais tarde.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
  });
});

describe('DUNS-11: the removal result stays visible when the day reload fails', () => {
  const DATE = '2026-12-02';
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    getExec.mockResolvedValue([]);
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    unschedule.mockResolvedValue(undefined);
  });
  afterEach(() => alertSpy.mockRestore());

  it('shows "Agendamento removido." together with the day error', async () => {
    await open(DATE);
    await fireEvent.press(await screen.findByRole('button', { name: 'Remover agendamento' }));
    const buttons = alertSpy.mock.calls[0][2] as { onPress?: () => void }[];
    getDay.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await act(async () => buttons[1].onPress?.());

    expect(await screen.findByText('Não foi possível carregar o dia. Tente de novo.')).toBeTruthy();
    expect(screen.getByText('Agendamento removido.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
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

// navigation-ux: the "Voltar" at the end of the body became the bar's (deliberate change, NAV-19).
describe('navigation-ux: the native bar of the day', () => {
  it('NAV-02, NAV-13, NAV-19: the bar is titled "Dia" and the body has no "Voltar"', async () => {
    await open('2026-12-02');
    await screen.findByText('Carga registrada: 40-45kg');

    expect(shownTitles()).toEqual(['Dia']);
    expect(screen.getAllByRole('button', { name: 'Voltar' })).toHaveLength(1); // the bar's, opened without history
  });

  it('NAV-13: the title stays "Dia" for an invalid date', async () => {
    await open('2026-13-45');
    await screen.findByText('Data inválida.');

    expect(shownTitles()).toEqual(['Dia']);
  });

  it('NAV-08: opened without history, "Voltar" goes to /diario and not to another tab', async () => {
    await open('2026-12-02');
    await screen.findByText('Carga registrada: 40-45kg');
    expect(router.canGoBack()).toBe(true); // the tab history alone: router.back() would land on Início

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    await waitFor(() => expect(screen).toHavePathname('/diario'));
  });

  it('NAV-05, NAV-16: pushed from the calendar, the native back stays, labelled "Calendário"', async () => {
    await open('2026-12-02', '/diario');
    await act(async () => router.push('/diario/2026-12-02' as never));
    await screen.findByText('Carga registrada: 40-45kg');

    expect(shownTitles()).toEqual(['Dia']);
    expect(hiddenHeaderTitles()).toContain('Calendário'); // the calendar under it labels the iOS back
    expect(shownHeaders()[0].backTitle).toBeUndefined(); // NAV-16: the label comes from the previous screen
    expect(shownHeaders()[0].hideBackButton).toBe(false);
    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull();
  });

  it('NAV-23: the body leaves the top inset to the bar', async () => {
    await open('2026-12-02');
    await screen.findByText('Carga registrada: 40-45kg');

    expect(safeAreaEdges()).toEqual([{ top: 'off', right: 'additive', bottom: 'additive', left: 'additive' }]);
  });
});

describe('DIARY-26, edge: coming back from the training reloads the day', () => {
  it('loads the day, goes to training/<date>, comes back and loads it again with the new load', async () => {
    await open('2026-12-02');
    await screen.findByText('Carga registrada: 40-45kg');
    expect(getDay).toHaveBeenCalledTimes(1);
    expect(getExec).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));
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

describe('DUNS-02..15: removing the schedule from the day', () => {
  const REMOVE = { name: 'Remover agendamento' };
  const DATE = '2026-12-02';
  let alertSpy: jest.SpyInstance;
  const scheduled = (hasExecutions = false) => cyclesOf([{ date: DATE, has_executions: hasExecutions, completed: hasExecutions }]);

  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    getExec.mockResolvedValue([]);
    getCycles.mockResolvedValue(scheduled());
  });
  afterEach(() => alertSpy.mockRestore());

  async function confirm() {
    const buttons = alertSpy.mock.calls[alertSpy.mock.calls.length - 1][2] as { text: string; onPress?: () => void }[];
    await act(async () => buttons[1].onPress?.());
  }
  async function press() {
    await fireEvent.press(await screen.findByRole('button', REMOVE));
  }

  it('shows the button after "Iniciar treino" and asks with the specified alert', async () => {
    await open(DATE);
    await press();

    const labels = screen.getAllByRole('button').map((node) => node.props.accessibilityLabel);
    expect(labels.indexOf('Remover agendamento')).toBe(labels.indexOf('Iniciar treino') + 1);
    expect(alertSpy).toHaveBeenCalledWith(
      'Remover agendamento?',
      'O treino Treino A de quarta-feira, 2 de dezembro de 2026 deixa de estar agendado. Você pode agendar de novo depois.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Remover', style: 'destructive', onPress: expect.any(Function) },
      ],
      { cancelable: true },
    );
  });

  it('cancelling calls no API', async () => {
    await open(DATE);
    await press();

    expect(unschedule).not.toHaveBeenCalled();
    expect(screen.queryByText('Agendamento removido.')).toBeNull();
  });

  it('success: one call, message, empty day, month reloaded, keys without sensitive data', async () => {
    unschedule.mockResolvedValue(undefined);
    await open(DATE);
    await press();
    await screen.findByText('Treino A');
    expect(getMonth).toHaveBeenCalledTimes(1);
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
    getCycles.mockResolvedValue(cyclesOf([]));
    await confirm();

    expect(unschedule).toHaveBeenCalledTimes(1);
    expect(unschedule).toHaveBeenCalledWith(DATE);
    expect(await screen.findByText('Nenhum treino agendado para este dia.')).toBeTruthy();
    expect(screen.getByRole('alert')).toHaveTextContent('Agendamento removido.');
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
    expect(getMonth.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(client.getQueryCache().getAll().map((query) => query.queryKey))).not.toMatch(/a\.b\.c|40-45/);
  });

  it('409: conflict message, day and cycles reloaded, then "Treino concluído..." without the button', async () => {
    unschedule.mockRejectedValue(new AppApiError('http', { status: 409 }));
    await open(DATE);
    await press();
    await screen.findByText('Treino A');
    getCycles.mockResolvedValue(scheduled(true));
    const dayCalls = getDay.mock.calls.length;
    await confirm();

    expect(await screen.findByText('Este treino já tem cargas registradas e não pode ser desagendado.')).toBeTruthy();
    expect(await screen.findByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
    expect(getDay.mock.calls.length).toBeGreaterThan(dayCalls);
  });

  it('404: gone message and the day reloaded', async () => {
    unschedule.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await open(DATE);
    await press();
    await screen.findByText('Treino A');
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await confirm();

    expect(await screen.findByText('Este dia já não tem treino agendado.')).toBeTruthy();
    expect(await screen.findByText('Nenhum treino agendado para este dia.')).toBeTruthy();
  });

  it('network or 5xx: generic message in an alert, the button stays and nothing is reloaded', async () => {
    unschedule.mockRejectedValue(new AppApiError('http', { status: 500 }));
    await open(DATE);
    await press();
    await screen.findByText('Treino A');
    const dayCalls = getDay.mock.calls.length;
    await confirm();

    expect(await screen.findByText('Não foi possível remover o agendamento. Tente de novo.')).toBeTruthy();
    expect(screen.getByRole('button', REMOVE)).toBeTruthy();
    expect(getDay.mock.calls.length).toBe(dayCalls);
  });

  it('busy: loading button, repeated taps ignored; a new removal clears the previous message', async () => {
    unschedule.mockRejectedValueOnce(new AppApiError('network'));
    await open(DATE);
    await press();
    await confirm();
    await screen.findByText('Não foi possível remover o agendamento. Tente de novo.');

    let finish!: () => void;
    unschedule.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await press();
    await confirm();
    expect(screen.queryByText('Não foi possível remover o agendamento. Tente de novo.')).toBeNull();
    expect(screen.getByRole('button', REMOVE).props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await confirm();
    expect(unschedule).toHaveBeenCalledTimes(2);
    await act(async () => finish());
  });

  it.each([
    ['success', undefined],
    ['409', 409],
    ['404', 404],
    ['error', 500],
  ])('DUNS-18: no console call carries a token, a load or the error body on %s', async (_name, status) => {
    const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;
    const spies = methods.map((method) => jest.spyOn(console, method));
    if (status === undefined) unschedule.mockResolvedValue(undefined);
    else unschedule.mockRejectedValue(Object.assign(new AppApiError('http', { status }), { message: 'carga 40-45kg a.b.c corpo-do-erro' }));
    await open(DATE);
    await press();
    await screen.findByText('Treino A');
    await confirm();
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls.map((call) => call.map(String))));
    spies.forEach((spy) => spy.mockRestore());

    expect(logged).not.toMatch(/40-45|a\.b\.c|corpo-do-erro|88kg|77kg/);
  });

  it('offline: disabled button and the text without tapping, no alert', async () => {
    online.mockReturnValue(false);
    await open(DATE);

    const button = await screen.findByRole('button', REMOVE);
    expect(screen.getByText('Remover precisa de internet.')).toBeTruthy();
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it.each([
    ['an older backend without scheduled_dates', cyclesOf(undefined)],
    ['cycles that failed to load', null],
  ])('DUNS-03: %s: no button and the unavailable text', async (_name, cycles) => {
    // a 4xx is not retried, so the query settles as failed at once (a network failure retries first)
    if (cycles === null) getCycles.mockRejectedValue(new AppApiError('http', { status: 400 }));
    else getCycles.mockResolvedValue(cycles);
    await open(DATE);

    expect(await screen.findByText('Remover agendamento ainda não está disponível.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
    expect(screen.queryByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeNull();
  });

  it.each([
    ['a date outside every list', cyclesOf([{ date: '2026-12-09', has_executions: false, completed: false }])],
    ['an empty list of dates', cyclesOf([])],
  ])('DUNS-02: %s with the server rule still shows the button', async (_name, cycles) => {
    getCycles.mockResolvedValue(cycles);
    await open(DATE);

    expect(await screen.findByRole('button', REMOVE)).toBeTruthy();
  });

  it('the reported scenario: scheduled day, no loads, scheduled_dates that does not list it: the button shows and no explanation', async () => {
    getCycles.mockResolvedValue(cyclesOf([{ date: '2026-12-09', has_executions: false, completed: false }]));
    await open(DATE);

    expect(await screen.findByRole('button', REMOVE)).toBeTruthy();
    expect(screen.queryByText('Remover agendamento ainda não está disponível.')).toBeNull();
    expect(screen.queryByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeNull();
  });

  it('DUNS-20: cycle-trainings from the stored copy: no button, the unconfirmed text', async () => {
    await putResponse(mockDb, '7', 'cycle-trainings', cyclesOf([{ date: DATE, has_executions: false, completed: false }]), NOW.getTime());
    getCycles.mockRejectedValue(new AppApiError('network'));
    await open(DATE);

    expect(await screen.findByText('Não foi possível confirmar agora. Tente de novo mais tarde.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
  });

  it('DUNS-20: the day read from the stored copy: no button, the unconfirmed text', async () => {
    await putResponse(mockDb, '7', exercisesCacheKey(DATE), workout, NOW.getTime());
    getDay.mockRejectedValue(new AppApiError('network'));
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    await open(DATE);

    expect(await screen.findByText('Não foi possível confirmar agora. Tente de novo mais tarde.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
  });

  it('DUNS-20: the day from the network but the executions from the stored copy: no button, the unconfirmed text', async () => {
    await putResponse(mockDb, '7', 'executions:10', [], NOW.getTime());
    getExec.mockRejectedValue(new AppApiError('network'));
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    await open(DATE);

    expect(await screen.findByText('Não foi possível confirmar agora. Tente de novo mais tarde.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
  });

  it('DUNS-20: the executions failed with no copy: no button', async () => {
    getExec.mockRejectedValue(new AppApiError('http', { status: 400 }));
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    await open(DATE);
    await screen.findByText('Não foi possível carregar as cargas registradas.');

    expect(screen.queryByRole('button', REMOVE)).toBeNull();
  });

  it('DUNS-20: everything from the network: the button shows', async () => {
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    await open(DATE);

    expect(await screen.findByRole('button', REMOVE)).toBeTruthy();
    expect(screen.queryByText('Não foi possível confirmar agora. Tente de novo mais tarde.')).toBeNull();
  });

  it('DUNS-20: cycle-trainings loaded and its reload failed: the old data is not confirmed, no button', async () => {
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    await open(DATE);
    await screen.findByRole('button', REMOVE);

    getCycles.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await act(async () => {
      await client.refetchQueries({ queryKey: ['cycle-trainings'] });
    });

    expect(await screen.findByText('Não foi possível confirmar agora. Tente de novo mais tarde.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
  });

  it('DUNS-20: only cycle-trainings unconfirmed: one "Tentar de novo" that reloads it and brings the button', async () => {
    await putResponse(mockDb, '7', 'cycle-trainings', cyclesOf([{ date: DATE, has_executions: false, completed: false }]), NOW.getTime());
    getCycles.mockRejectedValue(new AppApiError('network'));
    await open(DATE);
    await screen.findByText('Não foi possível confirmar agora. Tente de novo mais tarde.');

    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(1);
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('button', REMOVE)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it('DUNS-20: the day from the stored copy keeps a single "Tentar de novo" (the copy label one)', async () => {
    await putResponse(mockDb, '7', exercisesCacheKey(DATE), workout, NOW.getTime());
    getDay.mockRejectedValue(new AppApiError('network'));
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    await open(DATE);
    await screen.findByText('Não foi possível confirmar agora. Tente de novo mais tarde.');

    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(1);
  });

  it('DUNS-20: other states offer no "Tentar de novo" of the removal', async () => {
    getCycles.mockResolvedValue(cyclesOf([{ date: DATE, has_executions: false, completed: false }]));
    await open(DATE);
    await screen.findByRole('button', REMOVE);

    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it('DUNS-20: a stored copy does not hide a conclusion (has_executions wins)', async () => {
    await putResponse(mockDb, '7', 'cycle-trainings', cyclesOf([{ date: DATE, has_executions: true, completed: true }]), NOW.getTime());
    getCycles.mockRejectedValue(new AppApiError('network'));
    await open(DATE);

    expect(await screen.findByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
  });

  it('cycle-trainings still loading: no button and no text', async () => {
    getCycles.mockReturnValue(new Promise(() => undefined));
    await open(DATE);
    await screen.findByText('Iniciar treino');

    expect(screen.queryByRole('button', REMOVE)).toBeNull();
    expect(screen.queryByText('Remover agendamento ainda não está disponível.')).toBeNull();
    expect(screen.queryByText('Não foi possível confirmar as cargas do dia. Tente de novo mais tarde.')).toBeNull();
  });

  it('DUNS-19: unreadable loads: no button, the loads text and no concluded notice', async () => {
    getExec.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await open(DATE);
    await screen.findByText('Não foi possível carregar as cargas registradas.');

    expect(await screen.findByText('Não foi possível confirmar as cargas do dia. Tente de novo mais tarde.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
    expect(screen.queryByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeNull();
  });

  it.each([
    ['has_executions', scheduled(true), []],
    ['a registered load', scheduled(), executions],
  ])('%s: the notice replaces the button', async (_name, cycles, executionList) => {
    getCycles.mockResolvedValue(cycles);
    getExec.mockResolvedValue(executionList);
    await open(DATE);

    expect(await screen.findByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
  });

  it('a concluded draft not yet sent shows the notice and no button', async () => {
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 1,
      workout_date: DATE,
      loads: '["40"]',
      checked: '[true]',
      concluded_version: 1,
      saved_version: 0,
      dirty: 0,
      updated_at: 1,
    });
    await open(DATE);

    expect(await screen.findByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
  });
});
