import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Slot } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, type AlertButton } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { AppApiError } from '@/services/api/errors';
import {
  getAvailableTrainings,
  getCycleTrainings,
  getDayExercises,
  scheduleTraining,
  unscheduleTraining,
  type CycleTrainings,
} from '@/services/endpoints/diary';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { hiddenHeaderTitles, safeAreaEdges, shownHeaders, shownTitles } from '../support/stack-header';

const APP_DIR = path.resolve(__dirname, '../../src/app');
// Local noon, so the local calendar date is 2026-12-04 in any time zone.
const NOW = new Date(2026, 11, 4, 12, 0, 0);

let mockDb: TestDb;
// The background sync (outbox, prefetch) has its own tests; these routes are about something else.
jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn(), subscribe: () => () => undefined }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true, isOnline: () => true }));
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
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCycleTrainings: jest.fn(),
  getAvailableTrainings: jest.fn(),
  getDayExercises: jest.fn(),
  scheduleTraining: jest.fn(),
  unscheduleTraining: jest.fn(),
}));

const getCycles = jest.mocked(getCycleTrainings);
const getAvailable = jest.mocked(getAvailableTrainings);
const getDay = jest.mocked(getDayExercises);
const schedule = jest.mocked(scheduleTraining);
const unschedule = jest.mocked(unscheduleTraining);

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [
      { template_id: 5, name: 'Treino A', level: 2, frequency: '3x por semana', exercise_count: 8, scheduled_count: 2 },
      { template_id: 6, name: 'Treino B', level: 1, frequency: null, exercise_count: 6, scheduled_count: 0 },
    ],
  },
];

let client: QueryClient;
function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

async function open(url: string) {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id: 7, name: 'Maria', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: url });
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  jest.clearAllMocks();
  getCycles.mockResolvedValue(cycles);
  getAvailable.mockResolvedValue({ date: '2026-12-04', templates: [], scheduled_template_id: null, scheduled_cycle_id: null });
  getDay.mockRejectedValue(new Error('not needed'));
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => {
  jest.useRealTimers();
  mockDb.close();
});

describe('TRAIN-53: detail route', () => {
  it('opens the detail of the training named by the ids', async () => {
    await open('/treinos/3/6');

    expect(await screen.findByText('Nível 1')).toBeTruthy();
    expect(shownTitles()).toEqual(['Treino B']); // NAV-14: the name is the bar's title
    expect(screen.queryByText('Treino B')).toBeNull(); // NAV-18: and is not repeated in the body
    expect(screen.getByText('6 exercícios')).toBeTruthy();
    expect(screen.getByText('Agendado 0 vezes')).toBeTruthy();
    expect(screen.queryByText('Treino A')).toBeNull();
  });

  it('reads only the cycle list: no day exercises, no available trainings', async () => {
    await open('/treinos/3/6');
    await screen.findByText('Nível 1');

    expect(getCycles).toHaveBeenCalled();
    expect(getDay).not.toHaveBeenCalled();
    expect(getAvailable).not.toHaveBeenCalled();
  });

  it.each([
    ['unknown template', '/treinos/3/99'],
    ['unknown cycle', '/treinos/99/5'],
    ['non numeric ids', '/treinos/abc/xyz'],
  ])('%s shows "Treino não encontrado."', async (_name, url) => {
    await open(url);

    expect(await screen.findByText('Treino não encontrado.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Agendar' })).toBeNull();
  });
});

describe('TRAIN-62: schedule then "Executar agora"', () => {
  it('scheduling for today and tapping "Executar agora" opens training/<date>', async () => {
    schedule.mockResolvedValue({ schedule_id: 9, training_date: '2026-12-04' });
    await open('/treinos/3/5');
    await screen.findByText('Nível 2');

    await fireEvent.press(screen.getByLabelText('Hoje'));
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar' }));
    expect(await screen.findByText('Treino agendado.')).toBeTruthy();
    expect(schedule).toHaveBeenCalledWith({ training_date: '2026-12-04', template_id: 5, cycle_id: 3 });

    await fireEvent.press(screen.getByRole('button', { name: 'Executar agora' }));

    expect(screen).toHavePathname('/training/2026-12-04');
  });
});

describe('UNSCH-03..05, UNSCH-08, UNSCH-10, UNSCH-14: remove a schedule', () => {
  const withDates = (dates: { date: string; has_executions: boolean; completed?: boolean }[]): CycleTrainings => [
    { ...cycles[0], trainings: [{ ...cycles[0].trainings[0], scheduled_count: dates.length, scheduled_dates: dates }, cycles[0].trainings[1]] },
  ];
  const both = withDates([
    { date: '2026-12-07', has_executions: false, completed: false },
    { date: '2026-12-09', has_executions: true, completed: true },
  ]);
  const removeButton = (date: string) => screen.queryByRole('button', { name: `Remover agendamento de ${date}` });
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => alertSpy.mockRestore());

  async function confirmRemoval(date: string) {
    await fireEvent.press(screen.getByRole('button', { name: `Remover agendamento de ${date}` }));
    const buttons = alertSpy.mock.calls[0][2] as AlertButton[];
    await act(async () => {
      buttons.find((button) => button.text === 'Remover')?.onPress?.();
    });
  }

  it('UNSCH-03..05: two dates, only the one without loads has the button', async () => {
    getCycles.mockResolvedValue(both);
    await open('/treinos/3/5');

    expect(await screen.findByText('Agendado para 07/12/2026')).toBeTruthy();
    expect(screen.getByText('Agendado para 09/12/2026')).toBeTruthy();
    expect(removeButton('07/12/2026')).toBeTruthy();
    expect(removeButton('09/12/2026')).toBeNull();
    expect(screen.getByText('Treino concluído')).toBeTruthy();
  });

  it('UNSCH-05: a date concluded on the device has no button although the server says no loads', async () => {
    await upsertDraft(mockDb, '7', {
      schedule_id: 40,
      exercise_id: 1,
      workout_date: '2026-12-07',
      loads: '["40"]',
      checked: '[true]',
      concluded_version: 1,
      saved_version: 0,
      dirty: 0,
      updated_at: 1,
    });
    getCycles.mockResolvedValue(both);
    await open('/treinos/3/5');

    expect(await screen.findByText('Agendado para 07/12/2026')).toBeTruthy();
    // One exercise of 8: started, not concluded (DIARY-40).
    expect(await screen.findByText('Treino iniciado. Não pode ser removido.')).toBeTruthy();
    expect(screen.getAllByText('Treino concluído')).toHaveLength(1);
    expect(removeButton('07/12/2026')).toBeNull();
  });

  it('UNSCH-08: confirming removes the line after the list is reloaded', async () => {
    getCycles.mockResolvedValueOnce(both).mockResolvedValue(withDates([{ date: '2026-12-09', has_executions: true, completed: true }]));
    unschedule.mockResolvedValue(undefined);
    await open('/treinos/3/5');
    await screen.findByText('Agendado para 07/12/2026');

    await confirmRemoval('07/12/2026');

    expect(unschedule).toHaveBeenCalledWith('2026-12-07');
    expect(await screen.findByText('Agendamento removido.')).toBeTruthy();
    expect(await screen.findByText('Agendado 1 vez')).toBeTruthy();
    expect(screen.queryByText('Agendado para 07/12/2026')).toBeNull();
    expect(screen.getByText('Agendado para 09/12/2026')).toBeTruthy();
  });

  it('UNSCH-10: a 409 shows the message and the line becomes "Treino concluído"', async () => {
    getCycles.mockResolvedValueOnce(both).mockResolvedValue(
      withDates([
        { date: '2026-12-07', has_executions: true, completed: true },
        { date: '2026-12-09', has_executions: true, completed: true },
      ]),
    );
    unschedule.mockRejectedValue(new AppApiError('http', { status: 409 }));
    await open('/treinos/3/5');
    await screen.findByText('Agendado para 07/12/2026');

    await confirmRemoval('07/12/2026');

    expect(await screen.findByText('Este treino já tem cargas registradas e não pode ser desagendado.')).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText('Treino concluído')).toHaveLength(2));
    expect(removeButton('07/12/2026')).toBeNull();
    expect(screen.getByText('Agendado para 07/12/2026')).toBeTruthy();
  });

  it('UNSCH-12: a 5xx shows the message and keeps the date and its button in the list', async () => {
    getCycles.mockResolvedValue(both);
    unschedule.mockRejectedValue(new AppApiError('http', { status: 500 }));
    await open('/treinos/3/5');
    await screen.findByText('Agendado para 07/12/2026');

    await confirmRemoval('07/12/2026');

    expect(await screen.findByText('Não foi possível remover o agendamento. Tente de novo.')).toBeTruthy();
    expect(screen.getByText('Agendado para 07/12/2026')).toBeTruthy();
    expect(screen.getByText('Agendado para 09/12/2026')).toBeTruthy();
    expect(removeButton('07/12/2026')).toBeTruthy();
  });

  it('UNSCH-14: a response without scheduled_dates shows neither the list nor the button', async () => {
    await open('/treinos/3/5');

    expect(await screen.findByText('Agendado 2 vezes')).toBeTruthy();
    expect(screen.queryByText(/Agendado para/)).toBeNull();
    expect(screen.queryByText('Remover agendamento')).toBeNull();
  });
});

describe('navigation-ux: the native bar of the training detail', () => {
  it('NAV-03, NAV-15: while the list loads the bar shows "Treino"', async () => {
    getCycles.mockReturnValue(new Promise(() => undefined));
    await open('/treinos/3/5');

    expect(await screen.findByLabelText('Carregando treino')).toBeTruthy();
    expect(shownTitles()).toEqual(['Treino']);
  });

  it('NAV-15, NAV-19: a failed list shows "Treino", keeps "Tentar de novo" and has no "Voltar" in the body', async () => {
    getCycles.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await open('/treinos/3/5');

    expect(await screen.findByText('Não foi possível carregar os treinos.')).toBeTruthy();
    expect(shownTitles()).toEqual(['Treino']);
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Voltar' })).toHaveLength(1); // the bar's, opened without history
  });

  it('NAV-15, NAV-19: a training not found shows "Treino" and has no "Voltar" in the body', async () => {
    await open('/treinos/3/99');

    expect(await screen.findByText('Treino não encontrado.')).toBeTruthy();
    expect(shownTitles()).toEqual(['Treino']);
    expect(screen.getAllByRole('button', { name: 'Voltar' })).toHaveLength(1);
  });

  it('NAV-09: opened without history, "Voltar" goes to /treinos', async () => {
    await open('/treinos/3/5');
    await screen.findByText('Nível 2');

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    await waitFor(() => expect(screen).toHavePathname('/treinos'));
  });

  it('NAV-05, NAV-16: pushed from the list, the native back stays, labelled "Treinos"', async () => {
    await open('/treinos');
    await act(async () => router.push('/treinos/3/5' as never));
    await screen.findByText('Nível 2');

    expect(shownTitles()).toEqual(['Treino A']);
    expect(hiddenHeaderTitles()).toContain('Treinos');
    expect(shownHeaders()[0].backTitle).toBeUndefined(); // NAV-16: the label comes from the previous screen
    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull();
  });

  it('NAV-23: the body leaves the top inset to the bar', async () => {
    await open('/treinos/3/5');
    await screen.findByText('Nível 2');

    expect(safeAreaEdges()).toEqual([{ top: 'off', right: 'additive', bottom: 'additive', left: 'additive' }]);
  });
});

describe('ONE-02, ONE-03: the route gives the detail every cycle', () => {
  it('marks a date taken in another cycle and "Ver <treino>" opens it', async () => {
    const [force] = cycles;
    const entry = { date: '2026-12-04', has_executions: false, completed: false };
    getCycles.mockResolvedValue([
      force,
      { ...force, cycle_id: 4, cycle_name: 'Outro', trainings: [{ ...force.trainings[1], template_id: 9, name: 'Treino Z', scheduled_dates: [entry] }] },
    ]);
    await open('/treinos/3/5');

    await fireEvent.press(await screen.findByRole('radio', { name: 'Hoje, ocupado: Treino Z' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ver Treino Z' }));

    await waitFor(() => expect(screen).toHavePathname('/treinos/4/9'));
  });
});
