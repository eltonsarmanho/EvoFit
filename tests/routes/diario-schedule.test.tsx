import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { useIsOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import {
  getCalendarMonth,
  getCycleTrainings,
  getDayExercises,
  getExecutions,
  scheduleTraining,
  type CalendarMonth,
  type CycleTrainings,
  type DayExercises,
  type Execution,
} from '@/services/endpoints/diary';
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
  scheduleTraining: jest.fn(),
}));

const getMonth = jest.mocked(getCalendarMonth);
const getDay = jest.mocked(getDayExercises);
const getExec = jest.mocked(getExecutions);
const getCycles = jest.mocked(getCycleTrainings);
const schedule = jest.mocked(scheduleTraining);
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
  schedule.mockReset();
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


const FUTURE = '2026-12-10';
const OPTION_A = { name: 'Treino A, nível 1' } as const;
const none = () => getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
const cycles = (trainings: CycleTrainings[number]['trainings'], extra: Partial<CycleTrainings[number]> = {}): CycleTrainings => [
  { cycle_id: 3, cycle_name: 'Ciclo 1', start_date: '2026-12-01', end_date: '2026-12-31', trainings, ...extra },
];
const trainingA = { template_id: 5, name: 'Treino A', level: 1, frequency: null, exercise_count: 2, scheduled_count: 0, scheduled_dates: [] };
const trainingB = { template_id: 6, name: 'Treino B', level: 2, frequency: null, exercise_count: 3, scheduled_count: 0, scheduled_dates: [] };
const free = { template_id: 99, name: 'Treino Livre', level: 0, frequency: null, exercise_count: 1, scheduled_count: 0, scheduled_dates: [], free: true };

beforeEach(() => {
  none();
  getCycles.mockResolvedValue(cycles([trainingA, trainingB, free]));
});

describe('SCHD-10, SCHD-11, SCHD-20: offering the choice on an empty day', () => {
  it('lists the trainings of the cycle, with the free workout, and "Agendar" waits for a choice', async () => {
    await open(FUTURE);

    expect(await screen.findByText('Agendar treino')).toBeTruthy();
    expect(screen.getByRole('radio', OPTION_A)).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Treino B, nível 2' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Treino Livre' })).toBeTruthy();
    expect(screen.getByText('Você escolhe as atividades')).toBeTruthy();
    expect(screen.queryByText('Ciclo 1')).toBeNull(); // one cycle: no group name
    expect(screen.getByRole('button', { name: 'Agendar' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('today is offered too', async () => {
    await open('2026-12-04');

    expect(await screen.findByText('Agendar treino')).toBeTruthy();
  });

  it('choosing marks one option as checked, with a mark besides the color, and enables "Agendar"', async () => {
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));

    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole('radio', { name: 'Treino B, nível 2' }).props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByRole('button', { name: 'Agendar' }).props.accessibilityState).toMatchObject({ disabled: false });
    await fireEvent.press(screen.getByRole('radio', { name: 'Treino B, nível 2' }));
    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: false });
  });

  it('two cycles that cover the day are listed by the name of the cycle, and a third that does not is left out', async () => {
    getCycles.mockResolvedValue([
      ...cycles([trainingA]),
      ...cycles([trainingB], { cycle_id: 4, cycle_name: 'Ciclo 2' }),
      ...cycles([free], { cycle_id: 5, cycle_name: 'Ciclo 3', start_date: '2026-12-20' }),
    ]);
    await open(FUTURE);

    expect(await screen.findByText('Ciclo 1')).toBeTruthy();
    expect(screen.getByText('Ciclo 2')).toBeTruthy();
    expect(screen.queryByText('Ciclo 3')).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Treino Livre' })).toBeNull();
  });

  it('a cycle without trainings says so', async () => {
    getCycles.mockResolvedValue(cycles([]));
    await open(FUTURE);

    expect(await screen.findByText('Nenhum treino neste ciclo. Fale com seu treinador.')).toBeTruthy();
  });
});

describe('SCHD-10, SCHD-17: the first and the last day of the cycle', () => {
  beforeEach(() => getCycles.mockResolvedValue(cycles([trainingA], { start_date: '2026-12-10', end_date: '2026-12-12' })));

  it.each(['2026-12-10', '2026-12-12'])('offers %s, an edge of the cycle', async (date) => {
    await open(date);

    expect(await screen.findByText('Agendar treino')).toBeTruthy();
  });

  it.each(['2026-12-09', '2026-12-13'])('does not offer %s, just outside the cycle', async (date) => {
    await open(date);

    expect(await screen.findByText('Nenhum ciclo ativo neste dia.')).toBeTruthy();
    expect(screen.queryByText('Agendar treino')).toBeNull();
  });
});

describe('SCHD-12, SCHD-13: scheduling', () => {
  it('sends the chosen training for the day, then shows the day with the training and "Treino agendado."', async () => {
    schedule.mockResolvedValue({ schedule_id: 10, training_date: FUTURE });
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Treino B, nível 2' }));
    getDay.mockResolvedValue({ ...workout, date: FUTURE });

    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));

    expect(schedule).toHaveBeenCalledTimes(1);
    expect(schedule).toHaveBeenCalledWith({ training_date: FUTURE, template_id: 6, cycle_id: 3 });
    expect(await screen.findByRole('button', { name: 'Iniciar treino' })).toBeTruthy();
    expect(screen.getByText('Treino agendado.')).toBeTruthy();
    expect(screen.queryByText('Agendar treino')).toBeNull();
    expect(getDay.mock.calls.length).toBeGreaterThanOrEqual(2); // SCHD-13: the day was read again
    expect(getMonth).toHaveBeenCalledWith(2026, 12);
  });

  it('ignores a second tap while the request is in flight', async () => {
    let finish!: () => void;
    schedule.mockReturnValue(new Promise((resolve) => (finish = () => resolve({ schedule_id: 10, training_date: FUTURE }))));
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));

    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));
    await waitFor(() => expect(schedule).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ disabled: true });
    finish();
    await waitFor(() => expect(screen.getByText('Treino agendado.')).toBeTruthy());

    expect(schedule).toHaveBeenCalledTimes(1);
  });
});

describe('SCHD-14: no connection', () => {
  it('says "Agendar precisa de internet." and leaves "Agendar" disabled', async () => {
    online.mockReturnValue(false);
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));

    expect(screen.getByText('Agendar precisa de internet.')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Agendar' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(schedule).not.toHaveBeenCalled();
  });
});

describe('SCHD-15, SCHD-16: refusals', () => {
  async function tryScheduling() {
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));
    const reads = getDay.mock.calls.length;
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));
    return reads;
  }

  it('409: the message, the day read again and the choice kept', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 409 }));
    const reads = await tryScheduling();

    expect(await screen.findByText('Já há um treino nesta data. Veja o dia no Diário.')).toBeTruthy();
    await waitFor(() => expect(getDay.mock.calls.length).toBeGreaterThan(reads));
    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: true });
  });

  it('400: the message, the day read again and the choice kept', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 400 }));
    const reads = await tryScheduling();

    expect(await screen.findByText('Este treino não está disponível nesta data.')).toBeTruthy();
    await waitFor(() => expect(getDay.mock.calls.length).toBeGreaterThan(reads));
    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: true });
  });

  it('5xx: the generic message, the choice kept and the day not read again', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 500 }));
    const reads = await tryScheduling();

    expect(await screen.findByText('Não foi possível agendar o treino. Tente de novo.')).toBeTruthy();
    expect(getDay.mock.calls.length).toBe(reads);
    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: true });
  });

  it('a new choice clears the message', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 500 }));
    await tryScheduling();
    await screen.findByText('Não foi possível agendar o treino. Tente de novo.');

    await fireEvent.press(screen.getByRole('radio', { name: 'Treino B, nível 2' }));

    expect(screen.queryByText('Não foi possível agendar o treino. Tente de novo.')).toBeNull();
  });
});

describe('SCHD-17: days that are not offered', () => {
  it('a past day says there is no training, without the choice', async () => {
    await open('2026-12-02');

    expect(await screen.findByText('Nenhum treino agendado para este dia.')).toBeTruthy();
    expect(screen.queryByText('Agendar treino')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Agendar' })).toBeNull();
  });

  it('a day outside every active cycle says there is no active cycle', async () => {
    await open('2027-01-10');

    expect(await screen.findByText('Nenhum ciclo ativo neste dia.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Agendar' })).toBeNull();
  });

  it('with no active cycle at all it says the same', async () => {
    getCycles.mockResolvedValue([]);
    await open(FUTURE);

    expect(await screen.findByText('Nenhum ciclo ativo neste dia.')).toBeTruthy();
  });
});

describe('SCHD-18: a day that has the training', () => {
  it('offers no choice and keeps "Iniciar treino"', async () => {
    getDay.mockResolvedValue({ ...workout, date: FUTURE });
    await open(FUTURE);

    expect(await screen.findByRole('button', { name: 'Iniciar treino' })).toBeTruthy();
    expect(screen.queryByText('Agendar treino')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });
});

describe('SCHD-19: the list of cycles is not fresh', () => {
  it('from the stored copy: says so, offers "Tentar de novo" and keeps "Agendar" disabled', async () => {
    await putResponse(mockDb, '7', 'cycle-trainings', cycles([trainingA]), NOW.getTime());
    getCycles.mockRejectedValue(new AppApiError('network'));
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));

    expect(screen.getByText('A lista de treinos está desatualizada. Atualize para agendar.')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Agendar' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    getCycles.mockResolvedValue(cycles([trainingA]));
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => expect(screen.queryByText(/desatualizada/)).toBeNull());
    expect(screen.getByRole('button', { name: 'Agendar' }).props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('never read: says it could not load, with "Tentar de novo"', async () => {
    getCycles.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await open(FUTURE);

    expect(await screen.findByText('Não foi possível carregar os treinos para agendar.')).toBeTruthy();
    getCycles.mockResolvedValue(cycles([trainingA]));
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Agendar treino')).toBeTruthy();
  });
});

describe('edge cases of the choice', () => {
  it('a cycle with a single training still waits for the student to choose', async () => {
    getCycles.mockResolvedValue(cycles([trainingA]));
    await open(FUTURE);

    expect(await screen.findByRole('radio', OPTION_A)).toBeTruthy();
    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByRole('button', { name: 'Agendar' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('the options form one radio group, and only the chosen one shows a mark besides the color', async () => {
    await open(FUTURE);
    await screen.findByText('Agendar treino');
    const count = (match: (node: { type: string; props: Record<string, unknown> }) => boolean) => {
      const walk = (node: unknown): number => {
        if (!node || typeof node !== 'object') return 0;
        if (Array.isArray(node)) return node.reduce((sum: number, child) => sum + walk(child), 0);
        const element = node as { type: string; props: Record<string, unknown>; children?: unknown };
        return (match(element) ? 1 : 0) + walk(element.children);
      };
      return walk(screen.toJSON());
    };
    const svgCount = () => count((node) => node.type.includes('RNSVGSvgView'));
    expect(count((node) => node.props.accessibilityRole === 'radiogroup')).toBeGreaterThan(0);
    const before = svgCount();

    await fireEvent.press(screen.getByRole('radio', OPTION_A));

    expect(svgCount()).toBe(before + 1);
    await fireEvent.press(screen.getByRole('radio', { name: 'Treino B, nível 2' }));
    expect(svgCount()).toBe(before + 1); // moved, not added
  });

  it('while the request runs the options are disabled and "Agendar" shows its loading state', async () => {
    let finish!: () => void;
    schedule.mockReturnValue(new Promise((resolve) => (finish = () => resolve({ schedule_id: 10, training_date: FUTURE }))));
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));

    await waitFor(() => expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ disabled: true }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Treino B, nível 2' }));
    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: true }); // a press in flight changes nothing
    expect(screen.getByRole('button', { name: 'Agendar' }).props.accessibilityState).toMatchObject({ busy: true });
    finish();
    await waitFor(() => expect(screen.getByText('Treino agendado.')).toBeTruthy());
  });

  it('after a success the choice is cleared, even if the server day is not there yet', async () => {
    schedule.mockResolvedValue({ schedule_id: 10, training_date: FUTURE });
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));

    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));

    expect(await screen.findByText('Treino agendado.')).toBeTruthy();
    expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByRole('button', { name: 'Agendar' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('a success whose list reload fails keeps the old list marked as outdated', async () => {
    schedule.mockResolvedValue({ schedule_id: 10, training_date: FUTURE });
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));
    getCycles.mockRejectedValue(new AppApiError('http', { status: 400 }));

    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));

    expect(await screen.findByText('A lista de treinos está desatualizada. Atualize para agendar.')).toBeTruthy();
  });
});

describe('the choice belongs to one day', () => {
  it('the same screen opened on another date drops the choice and the message', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 500 }));
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));
    expect(await screen.findByText('Não foi possível agendar o treino. Tente de novo.')).toBeTruthy();

    await act(async () => router.setParams({ date: '2026-12-11' }));

    await waitFor(() => expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: false }));
    expect(screen.queryByText('Não foi possível agendar o treino. Tente de novo.')).toBeNull();
  });

  it('another day starts without a choice', async () => {
    await open(FUTURE);
    await fireEvent.press(await screen.findByRole('radio', OPTION_A));

    await act(async () => router.push('/diario/2026-12-11' as never));

    await waitFor(() => expect(screen.getByRole('radio', OPTION_A).props.accessibilityState).toMatchObject({ checked: false }));
  });
});
