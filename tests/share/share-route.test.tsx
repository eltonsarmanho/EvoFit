import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { StyleSheet, type ViewStyle } from 'react-native';

import { autoSyncGarmin } from '@/features/garmin/use-garmin-auto-sync';
import { autoSyncPolar } from '@/features/profile/polar';
import { isOnline, useIsOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import { getActivities, type Activity } from '@/services/endpoints/activities';
import {
  getCalendarMonth,
  getCycleTrainings,
  getDayExercises,
  getExecutions,
  type DayExercises,
} from '@/services/endpoints/diary';
import { getGarminState } from '@/services/endpoints/garmin';
import { getPolarState } from '@/services/endpoints/polar';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { queryClient } from '@/services/query/query-client';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { renderRoutes, studentUser } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn(), subscribe: () => () => undefined }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: jest.fn(() => true), isOnline: jest.fn(() => true) }));
jest.mock('@/features/training/queries', () => ({
  ...jest.requireActual('@/features/training/queries'),
  shouldRetry: () => false,
}));
jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/profile/polar', () => ({ ...jest.requireActual('@/features/profile/polar'), autoSyncPolar: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn(), autoSyncGarmin: jest.fn() }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCalendarMonth: jest.fn(),
  getDayExercises: jest.fn(),
  getExecutions: jest.fn(),
  getCycleTrainings: jest.fn(),
}));
jest.mock('@/services/endpoints/activities', () => ({
  ...jest.requireActual('@/services/endpoints/activities'),
  getActivities: jest.fn(),
}));
jest.mock('@/services/endpoints/garmin', () => ({
  ...jest.requireActual('@/services/endpoints/garmin'),
  getGarminState: jest.fn(),
}));
jest.mock('@/services/endpoints/polar', () => ({
  getPolarState: jest.fn(),
  syncPolarActivities: jest.fn(),
  startPolarConnection: jest.fn(),
  completePolarConnection: jest.fn(),
  disconnectPolar: jest.fn(),
}));

const DATE = '2026-12-02';
const day: DayExercises = {
  schedule_id: 10,
  training_type: 'Peito e tríceps',
  date: DATE,
  exercises: [1, 2].map((id) => ({
    id,
    exercise_name: `Exercício ${id}`,
    category: 'Peito',
    details: null,
    weight: null,
    last_session_weight: '30kg',
    last_session_date: '2026-11-25',
    planned_sets: 3,
    planned_reps: '10',
    urls: null,
    order: id,
  })),
};
const executions = [1, 2].map((id) => ({ exercise_id: id, actual_weight: '40kg', sets_completed: 3 }));
const activity: Activity = { date: DATE, duration: 3120, calories: 386, hr_avg: 118, hr_max: 162 };

const getDay = jest.mocked(getDayExercises);
const getExec = jest.mocked(getExecutions);
const getMonth = jest.mocked(getCalendarMonth);
const getCycles = jest.mocked(getCycleTrainings);
const activities = jest.mocked(getActivities);
const garmin = jest.mocked(getGarminState);
const polar = jest.mocked(getPolarState);
const sync = jest.mocked(autoSyncGarmin);

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 4, 12, 0, 0), doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
  resetFakeSecureStore();
  await resetAppForTest();
  queryClient.clear();
  jest.clearAllMocks();
  jest.mocked(isOnline).mockReturnValue(true);
  jest.mocked(useIsOnline).mockReturnValue(true);
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  getDay.mockResolvedValue(day);
  getExec.mockResolvedValue(executions);
  getMonth.mockResolvedValue(month);
  getCycles.mockResolvedValue([]);
  activities.mockResolvedValue({ physiological_activities: [] });
  garmin.mockResolvedValue({ has_credentials: false } as never);
  polar.mockResolvedValue({ is_authorized: false } as never);
});
afterEach(() => jest.useRealTimers());

const month = { days: [{ date: DATE, scheduled_training: 'Peito e tríceps', completed: true }] };
/** The day as the Diário shows it with a watch: what the calendar computed from the activity. */
const watched = { days: [{ ...month.days[0], avg_hr: 118, max_hr: 162, intensity_zone: 'Zona 3', calories: 386 }] };
const open = (date = DATE) => renderRoutes(`/compartilhar/${date}`, { session: studentUser });
const art = () => screen.findByRole('image', { name: /Arte do treino/ });

it('SHARE-03: shows the preview of the concluded day with its real numbers', async () => {
  await open();

  const label = (await art()).props.accessibilityLabel;
  for (const part of ['Peito e tríceps', '2 de dezembro de 2026', '2 exercícios', '2 cargas subiram', 'Maria']) {
    expect(label).toContain(part);
  }
  expect(label).not.toMatch(/Silva|kcal/);
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Personalizar' })));
  await act(async () => fireEvent.press(screen.getByRole('tab', { name: 'Performance' })));
  expect((await art()).props.accessibilityLabel).toContain('6 séries');
  expect(screen.getByRole('button', { name: 'Compartilhar' })).toBeTruthy();
});

it('SHARE-21: puts the minutes, kcal and zone of the watch on the art', async () => {
  getMonth.mockResolvedValue(watched);
  activities.mockResolvedValue({ physiological_activities: [activity, { ...activity, date: '2026-12-01', calories: 999 }] });
  await open();

  expect((await art()).props.accessibilityLabel).toContain('52 minutos, 386 kcal, Zona 3 moderada');
  expect(activities).toHaveBeenCalledWith(3);
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Personalizar' })));
  expect(screen.getByRole('switch', { name: 'Mostrar dados do relógio' })).toBeTruthy();
});

it('keeps the art without the watch when its read fails', async () => {
  activities.mockRejectedValue(new AppApiError('http', { status: 500 }));
  await open();

  expect((await art()).props.accessibilityLabel).not.toContain('kcal');
});

it('SHARE-09: shares nothing while an exercise is missing', async () => {
  getExec.mockResolvedValue(executions.slice(0, 1));
  getMonth.mockResolvedValue({ days: [] });
  await open();

  expect(await screen.findByText('Conclua todos os exercícios para compartilhar.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Compartilhar' })).toBeNull();
});

it('SHARE-10: builds the art from the stored copy without internet', async () => {
  getMonth.mockResolvedValue(watched);
  activities.mockResolvedValue({ physiological_activities: [activity] });
  const view = await open();
  await art();
  await view.unmount();
  queryClient.clear();
  const offline = new AppApiError('network');
  for (const read of [getDay, getExec, getMonth, getCycles, activities]) read.mockRejectedValue(offline);

  await open();

  expect((await art()).props.accessibilityLabel).toContain('386 kcal');
  expect(screen.getByText(/Atualizado há/)).toBeTruthy();
});

it('offers to try again when the day cannot be read', async () => {
  // A refusal is not retried, so the error shows at once.
  getDay.mockRejectedValue(new AppApiError('http', { status: 422 }));
  await open();

  expect(await screen.findByText('Não foi possível carregar o treino. Tente de novo.')).toBeTruthy();
  getDay.mockResolvedValue(day);
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' })));
  expect(await art()).toBeTruthy();
});

it('does not call the day unfinished when the loads cannot be read', async () => {
  getExec.mockRejectedValue(new AppApiError('http', { status: 500 }));
  getMonth.mockResolvedValue({ days: [] });
  await open();

  expect(await screen.findByText('Não foi possível carregar o treino. Tente de novo.')).toBeTruthy();
});

it('SHOW-05: a concluded day whose loads cannot be read makes no art, which could count a skipped exercise', async () => {
  getExec.mockRejectedValue(new AppApiError('http', { status: 500 }));
  getMonth.mockResolvedValue(month);
  await open();

  expect(await screen.findByText('Não foi possível carregar o treino. Tente de novo.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Compartilhar' })).toBeNull();
});

it('reads the watch again on "Tentar de novo"', async () => {
  getDay.mockRejectedValue(new AppApiError('http', { status: 422 }));
  activities.mockRejectedValue(new AppApiError('http', { status: 422 }));
  await open();
  await screen.findByRole('button', { name: 'Tentar de novo' });
  getDay.mockResolvedValue(day);
  getMonth.mockResolvedValue(watched);
  activities.mockResolvedValue({ physiological_activities: [activity] });

  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' })));

  expect(await screen.findByRole('image', { name: /386 kcal/ })).toBeTruthy();
});

it('says there is no connection when the day was never stored', async () => {
  jest.mocked(useIsOnline).mockReturnValue(false);
  getDay.mockRejectedValue(new AppApiError('http', { status: 422 }));
  await open();

  expect(await screen.findByText('Sem conexão. Este treino ainda não está salvo no aparelho.')).toBeTruthy();
});

it('agrees with the Diário when a month of the calendar cannot be read, without counting the week', async () => {
  getExec.mockResolvedValue(executions.slice(0, 1));
  getMonth.mockRejectedValue(new AppApiError('http', { status: 422 }));
  getCycles.mockResolvedValue([
    {
      cycle_id: 1,
      cycle_name: 'Ciclo',
      start_date: '2026-11-01',
      end_date: '2026-12-31',
      trainings: [
        {
          template_id: 1,
          name: 'Peito e tríceps',
          level: 1,
          frequency: null,
          exercise_count: 2,
          scheduled_count: 1,
          scheduled_dates: [{ date: DATE, has_executions: true, completed: true }],
        },
      ],
    },
  ]);
  await open();
  await art();
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Personalizar' })));
  await act(async () => fireEvent.press(screen.getByRole('tab', { name: 'Performance' })));

  const label = (await art()).props.accessibilityLabel;
  expect(label).toContain('1 carga subiu');
  expect(label).not.toContain('treino da semana');
});

it('SHARE-11: keeps the choice of hiding the name on the device', async () => {
  const view = await open();
  await art();
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Personalizar' })));
  await act(async () => fireEvent.press(screen.getByRole('switch', { name: 'Mostrar meu nome' })));
  await view.unmount();
  queryClient.clear();

  await open();

  expect((await art()).props.accessibilityLabel).not.toContain('Maria');
});

it('draws no art before the stored choice about the name is read', async () => {
  const first = mockDb.first.bind(mockDb);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  jest.spyOn(mockDb, 'first').mockImplementation(async (sql, params) => {
    if (params?.includes('share:show-name')) await held;
    return first(sql, params);
  });
  await open();
  await act(async () => jest.advanceTimersByTimeAsync(1000));

  expect(screen.queryByRole('image', { name: /Arte do treino/ })).toBeNull();
  await act(async () => release());
  expect(await art()).toBeTruthy();
});

it('marks the retry of a stored copy as secondary, under the one primary action', async () => {
  const view = await open();
  await art();
  await view.unmount();
  queryClient.clear();
  for (const read of [getDay, getExec, getMonth, getCycles, activities]) read.mockRejectedValue(new AppApiError('network'));

  await open();
  await art();

  const style = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style) as ViewStyle;
  expect(style('Tentar de novo').borderWidth).toBeGreaterThan(0);
  expect(style('Compartilhar').borderWidth ?? 0).toBe(0);
});

it('SHARE-24: shows a workout the watch recorded as another sport, as the Diário does', async () => {
  getMonth.mockResolvedValue({ days: [{ ...month.days[0], avg_hr: 104, max_hr: 146, intensity_zone: 'Zona 3', calories: 424 }] });
  activities.mockResolvedValue({
    physiological_activities: [{ date: DATE, duration: 5446, calories: 424, hr_avg: 104, hr_max: 146 }],
  });
  await open();

  expect((await art()).props.accessibilityLabel).toContain('91 minutos, 424 kcal, Zona 3 moderada');
});

it('SHARE-24: keeps the kcal and the zone of the Diário when the activities cannot be read', async () => {
  getMonth.mockResolvedValue(watched);
  activities.mockRejectedValue(new AppApiError('http', { status: 500 }));
  await open();

  const label = (await art()).props.accessibilityLabel;
  expect(label).toContain('386 kcal, Zona 3 moderada');
  expect(label).not.toMatch(/minutos/);
});

it('refuses an invalid date', async () => {
  await open('2026-02-30');

  expect(await screen.findByText('Data inválida.')).toBeTruthy();
});

describe('SHARE-26: fetching the watch', () => {
  const connected = () => garmin.mockResolvedValue({ has_credentials: true, status: 'connected' } as never);

  it('syncs on request and puts the new activity on the art', async () => {
    connected();
    await open();
    await art();
    getMonth.mockResolvedValue(watched);
    activities.mockResolvedValue({ physiological_activities: [activity] });

    await act(async () => fireEvent.press(await screen.findByRole('link', { name: 'Buscar dados do relógio' })));

    await waitFor(() => expect(screen.getByRole('image', { name: /386 kcal/ })).toBeTruthy());
    expect(sync).toHaveBeenCalledWith('7', true);
    expect(autoSyncPolar).toHaveBeenCalledWith('7', true);
    expect(screen.queryByRole('link', { name: 'Buscar dados do relógio' })).toBeNull();
  });

  it('says when the watch has nothing for the date', async () => {
    connected();
    await open();

    await act(async () => fireEvent.press(await screen.findByRole('link', { name: 'Buscar dados do relógio' })));

    expect(await screen.findByText('Nenhum dado do relógio nesta data.')).toBeTruthy();
  });

  it('does not say the watch has nothing when the calendar fails', async () => {
    connected();
    await open();
    await art();
    getMonth.mockRejectedValue(new AppApiError('http', { status: 500 }));

    await act(async () => fireEvent.press(await screen.findByRole('link', { name: 'Buscar dados do relógio' })));

    expect(await screen.findByText('Não foi possível buscar os dados do relógio. Tente de novo.')).toBeTruthy();
    expect(screen.queryByText(/Nenhum dado do relógio/)).toBeNull();
  });

  const search = () =>
    act(async () => fireEvent.press(await screen.findByRole('link', { name: 'Buscar dados do relógio' })));

  it('does not say the watch has nothing without internet', async () => {
    connected();
    await open();
    await art();
    jest.mocked(isOnline).mockReturnValue(false);

    await search();

    expect(await screen.findByText('Sem conexão. Tente de novo quando houver internet.')).toBeTruthy();
    expect(sync).not.toHaveBeenCalled();
  });

  it('does not say the watch has nothing when the read fails', async () => {
    connected();
    await open();
    await art();
    activities.mockRejectedValue(new AppApiError('http', { status: 500 }));

    await search();

    expect(await screen.findByText('Não foi possível buscar os dados do relógio. Tente de novo.')).toBeTruthy();
    expect(screen.queryByText(/Nenhum dado do relógio/)).toBeNull();
  });

  it('asks to reconnect a watch with an expired connection', async () => {
    garmin.mockResolvedValue({ has_credentials: true, needs_reauthentication: true } as never);
    await open();

    await search();

    expect(await screen.findByText('A conexão do relógio expirou. Entre de novo pelo Início.')).toBeTruthy();
  });

  it('is not offered without a connected watch', async () => {
    await open();
    await art();

    expect(screen.queryByRole('link', { name: 'Buscar dados do relógio' })).toBeNull();
  });
});

describe('the entry in the day of the Diário', () => {
  const openDay = () => renderRoutes(`/diario/${DATE}`, { session: studentUser });
  const labels = () => screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);

  it('SHARE-01, UXS-22: offers it above "Abrir treino" and opens the preview of that date', async () => {
    await openDay();
    await screen.findByRole('button', { name: 'Compartilhar treino' });
    expect(labels().indexOf('Abrir treino')).toBeGreaterThan(-1);
    expect(labels().indexOf('Compartilhar treino')).toBeLessThan(labels().indexOf('Abrir treino'));

    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Compartilhar treino' })));

    expect(screen).toHavePathname(`/compartilhar/${DATE}`);
    expect(await art()).toBeTruthy();
  });

  it('SHARE-02: offers it with no set ticked', async () => {
    getExec.mockResolvedValue(executions.map((item) => ({ ...item, sets_completed: 0 })));
    getMonth.mockResolvedValue({ days: [] });
    await openDay();

    expect(await screen.findByRole('button', { name: 'Compartilhar treino' })).toBeTruthy();
  });

  it('SHARE-09: says why while an exercise is missing', async () => {
    getExec.mockResolvedValue(executions.slice(0, 1));
    getMonth.mockResolvedValue({ days: [] });
    await openDay();

    expect(await screen.findByText('Conclua todos os exercícios para compartilhar.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Compartilhar treino' })).toBeNull();
  });

  it('does not say an exercise is missing when the loads cannot be read', async () => {
    // One exercise concluded on the device and not sent, the rest unknown.
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 1,
      workout_date: DATE,
      loads: JSON.stringify(['40', '40', '40']),
      checked: JSON.stringify([true, true, true]),
      concluded_version: 1,
      saved_version: 0,
      dirty: 1,
      updated_at: Date.now(),
    });
    getExec.mockRejectedValue(new AppApiError('http', { status: 422 }));
    getMonth.mockResolvedValue({ days: [] });
    await openDay();

    await screen.findByRole('button', { name: 'Iniciar treino' });
    expect(screen.queryByText(/compartilhar/i)).toBeNull();
  });

  it('SHOW-08: does not offer it on a concluded day whose loads cannot be read, which may be all skipped', async () => {
    getExec.mockRejectedValue(new AppApiError('http', { status: 422 }));
    getMonth.mockResolvedValue(month);
    await openDay();

    await screen.findByRole('button', { name: 'Abrir treino' });
    expect(screen.queryByText(/compartilhar/i)).toBeNull();
  });

  it('says nothing about sharing on a workout not started', async () => {
    getExec.mockResolvedValue([]);
    getMonth.mockResolvedValue({ days: [] });
    await openDay();

    await screen.findByRole('button', { name: 'Iniciar treino' });
    expect(screen.queryByText(/compartilhar/i)).toBeNull();
  });
});
