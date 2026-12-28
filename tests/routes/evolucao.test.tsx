import { localIsoDate } from '@/features/training/domain/dates';
import fs from 'fs';
import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { AccessibilityInfo, Alert, BackHandler, ScrollView } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { AppApiError } from '@/services/api/errors';
import {
  createMeasurement,
  deleteMeasurement,
  getBodyHistory,
  updateMeasurement,
  type BodyHistory,
} from '@/services/endpoints/body-composition';
import { getIntensity, getLoadSeries, getWeeklyLoad } from '@/services/endpoints/charts';
import { migrate } from '@/services/local-store/migrations';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';
import { queryClient } from '@/services/query/query-client';

import { shownTitles } from '../support/stack-header';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

/** The day the native picker is showing. */
const chosenDate = () => localIsoDate(screen.getByTestId('date-picker').props.value);

unrefQueryTimers();

const APP_DIR = path.resolve(__dirname, '../../src/app');
const NOW = new Date(2026, 11, 4, 12, 0, 0);

let mockDb: TestDb;
let mockOnline = true;

jest.mock('@/features/training/use-training-sync', () => ({ useTrainingSync: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ useGarminAutoSync: jest.fn() }));
jest.mock('@/features/profile/use-polar-auto-sync', () => ({ usePolarAutoSync: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ kick: jest.fn(), subscribe: () => () => undefined }),
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCycleTrainings: jest.fn(async () => []),
}));
jest.mock('@/services/endpoints/charts', () => ({
  ...jest.requireActual('@/services/endpoints/charts'),
  getLoadSeries: jest.fn(),
  getIntensity: jest.fn(),
  getWeeklyLoad: jest.fn(),
}));
jest.mock('@/services/endpoints/body-composition', () => ({
  ...jest.requireActual('@/services/endpoints/body-composition'),
  getBodyHistory: jest.fn(),
  createMeasurement: jest.fn(),
  updateMeasurement: jest.fn(),
  deleteMeasurement: jest.fn(),
}));

const loadMock = jest.mocked(getLoadSeries);
const intensityMock = jest.mocked(getIntensity);
const weeklyMock = jest.mocked(getWeeklyLoad);
const historyMock = jest.mocked(getBodyHistory);
const createMock = jest.mocked(createMeasurement);
const updateMock = jest.mocked(updateMeasurement);
const deleteMock = jest.mocked(deleteMeasurement);

const load = {
  data: [{ date: '2026-12-01', trimp_diario: 10, carga_aguda: 5, carga_cronica: 4, acwr: 1.2, status: 'optimal' as const }],
};
const intensity = { distribution: [{ zona: 'Aeróbico Leve (Zona 2)', quantidade: 4 }] };
const weekly = { data: [{ date: '2026-11-30', zones: [{ zona: 'Aeróbico Leve (Zona 2)', trimp: 12 }] }] };
const emptyHistory: BodyHistory = { total: 0, measurements: [], weight_trend: null, latest_weight: null, weight_change: null };
const oneMeasurement: BodyHistory = {
  total: 1,
  measurements: [{ id: 1, measurement_date: '2026-12-04', weight: 72.5, body_fat_percentage: null, muscle_mass: null, waist_circumference: null }],
  weight_trend: null,
  latest_weight: 72.5,
  weight_change: null,
};

let client: QueryClient;
function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

async function open(initialUrl = '/evolucao', userId = 7) {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id: userId, name: 'Maria da Silva', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
  const view = await renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl });
  // These cases are about Esforço and Corpo: Cargas, the first view, has its own tests.
  if (initialUrl === '/evolucao') await fireEvent.press(await screen.findByRole('tab', { name: 'Esforço' }));
  return view;
}

const control = () => screen.getByTestId('evolution-scroll').props.refreshControl;

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockOnline = true;
  for (const mock of [loadMock, intensityMock, weeklyMock, historyMock, createMock, updateMock, deleteMock]) mock.mockReset();
  loadMock.mockResolvedValue(load);
  intensityMock.mockResolvedValue(intensity);
  weeklyMock.mockResolvedValue(weekly);
  historyMock.mockResolvedValue(emptyHistory);
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
});
afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
  jest.useRealTimers();
  mockDb.close();
});

describe('EVO-01, EVO-21: the tab and its selector', () => {
  it('adds Evolução after Treinos in the tab bar', async () => {
    await open('/');
    await screen.findByText('Olá, Maria!');

    const labels = screen.getAllByText(/^(Início|Treinos|Diário|Evolução)$/).map((node) => node.props.children);

    expect(labels).toEqual(['Início', 'Treinos', 'Evolução']);
  });

  it('UXS-26: opens on Cargas, with Esforço and Corpo beside it', async () => {
    await open('/');
    await screen.findByText('Olá, Maria!');
    await act(async () => router.push('/evolucao'));

    expect(await screen.findByText('Nenhum ciclo ativo.')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Cargas' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('tab', { name: 'Esforço' }).props.accessibilityState.selected).toBe(false);
    expect(screen.getByRole('tab', { name: 'Corpo' }).props.accessibilityState.selected).toBe(false);
  });

  it('UXS-27: Esforço reads 30 days, with the period one tap away and no native bar', async () => {
    await open();

    expect(await screen.findByText('Seu ritmo está equilibrado.')).toBeTruthy();
    expect(screen).toHavePathname('/evolucao');
    expect(screen.getByRole('header', { name: 'Evolução' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Esforço' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('tab', { name: 'Corpo' }).props.accessibilityState.selected).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver intensidade e semanas' }));
    expect(screen.getByRole('tab', { name: '30 dias' }).props.accessibilityState.selected).toBe(true);
    expect(loadMock).toHaveBeenCalledWith(30);
    expect(shownTitles()).toEqual([]);
  });

  it('"Corpo" shows the measurements and hides the training blocks', async () => {
    historyMock.mockResolvedValue(oneMeasurement);
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');

    await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' }));

    expect(await screen.findByText('Peso atual')).toBeTruthy();
    expect(screen.queryByText('Seu ritmo está equilibrado.')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Corpo' }).props.accessibilityState.selected).toBe(true);
  });

  it('takes colors from the theme tokens: no literal color in the screen or the layout', () => {
    for (const file of ['src/features/evolution/components/evolution-screen.tsx', 'src/app/(tabs)/evolucao.tsx', 'src/app/(tabs)/_layout.tsx']) {
      const source = fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/rgba?\(/);
    }
  });
});

describe('EVI-23: the design lab is gone', () => {
  it('Esforço offers no lab button, even in development', async () => {
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    expect(screen.queryByRole('button', { name: /Laboratório/ })).toBeNull();
  });
});

describe('HARD-07: "Atualizar" for the screen reader', () => {
  it('on the title reloads the view on screen', async () => {
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    loadMock.mockClear();

    await act(async () => void fireEvent(screen.getByRole('header', { name: 'Evolução' }), 'accessibilityAction'));

    await waitFor(() => expect(loadMock).toHaveBeenCalled());
  });
});

describe('EVO-18: offline and stored copies', () => {
  it('reads the stored copy, shows "Atualizado há" once and the offline banner, and both go away after a reload', async () => {
    mockOnline = false;
    const at = NOW.getTime() - 5 * 60_000;
    await putResponse(mockDb, '7', 'charts:calories-over-time:30', load, at);
    await putResponse(mockDb, '7', 'charts:intensity-distribution:30', intensity, at);
    await putResponse(mockDb, '7', 'charts:training-load:30', weekly, at);
    for (const mock of [loadMock, intensityMock, weeklyMock]) mock.mockRejectedValue(new AppApiError('network'));
    await open();

    expect(await screen.findByText('Atualizado há 5 min')).toBeTruthy();
    expect(screen.getAllByText('Atualizado há 5 min')).toHaveLength(1);
    expect(screen.getByText(/^Sem conexão\. Seus registros/)).toBeTruthy();
    expect(screen.getByText('Seu ritmo está equilibrado.')).toBeTruthy();

    mockOnline = true;
    loadMock.mockResolvedValue(load);
    intensityMock.mockResolvedValue(intensity);
    weeklyMock.mockResolvedValue(weekly);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull());
    expect(screen.queryByText(/^Sem conexão/)).toBeNull();
  });

  it('online with fresh data shows neither the label nor the banner', async () => {
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');

    expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();
    expect(screen.queryByText(/^Sem conexão/)).toBeNull();
  });

  it('the label of Corpo follows the stored copy of the history', async () => {
    mockOnline = false;
    await putResponse(mockDb, '7', 'body-composition:history', oneMeasurement, NOW.getTime() - 2 * 3_600_000);
    historyMock.mockRejectedValue(new AppApiError('network'));
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' }));

    expect(await screen.findByText('Atualizado há 2 h')).toBeTruthy();
  });
});

describe('EVO-19: pull to refresh', () => {
  it('reloads only the three charts of Treino, shows the indicator while it runs and clears it after', async () => {
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    loadMock.mockClear();
    intensityMock.mockClear();
    weeklyMock.mockClear();
    historyMock.mockClear();
    let release!: () => void;
    loadMock.mockReturnValue(new Promise((resolve) => (release = () => resolve(load))));

    await act(async () => control().props.onRefresh());

    expect(control().props.refreshing).toBe(true);
    await act(async () => release());
    await waitFor(() => expect(control().props.refreshing).toBe(false));
    // Each chart reads the period on screen and the 90 day history.
    for (const mock of [loadMock, intensityMock, weeklyMock]) expect(mock.mock.calls.map(([days]) => days).sort()).toEqual([30, 90]);
    expect(historyMock).not.toHaveBeenCalled();
  });

  it('on Corpo reloads only the history', async () => {
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' }));
    await screen.findByText('Nenhuma medição registrada ainda.');
    loadMock.mockClear();
    historyMock.mockClear();

    await act(async () => control().props.onRefresh());

    await waitFor(() => expect(control().props.refreshing).toBe(false));
    expect(historyMock).toHaveBeenCalledTimes(1);
    expect(loadMock).not.toHaveBeenCalled();
  });

  it('clears the indicator when the reload fails', async () => {
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    for (const mock of [loadMock, intensityMock, weeklyMock]) mock.mockRejectedValue(new AppApiError('http', { status: 403 }));

    await act(async () => control().props.onRefresh());

    await waitFor(() => expect(control().props.refreshing).toBe(false));
  });
});

describe('EVO-20: another user', () => {
  it('never shows the stored copy of another user', async () => {
    const at = NOW.getTime() - 60_000;
    await putResponse(mockDb, '8', 'charts:calories-over-time:30', load, at);
    await putResponse(mockDb, '8', 'charts:intensity-distribution:30', intensity, at);
    await putResponse(mockDb, '8', 'charts:training-load:30', weekly, at);
    for (const mock of [loadMock, intensityMock, weeklyMock]) mock.mockRejectedValue(new AppApiError('network'));
    await open('/evolucao', 7);

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver intensidade e semanas' }));
      expect(await screen.findAllByText('Não foi possível carregar este gráfico.')).toHaveLength(3);
    expect(screen.queryByText('Seu ritmo está equilibrado.')).toBeNull();
    expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();
  });
});

describe('EVO-20: signing in as another user on the same device', () => {
  it('user A signs out and user B signs in: nothing of A is rendered and B is never served A\'s stored copy', async () => {
    // the real singleton client, the one the session manager clears when a session ends
    client = queryClient;
    queryClient.setDefaultOptions({ queries: { retryDelay: 0 } });
    try {
      const risky = { data: [{ ...load.data[0], status: 'high' as const, acwr: 1.9 }] };
      loadMock.mockResolvedValue(risky);
      historyMock.mockResolvedValue(oneMeasurement);
      const first = await open('/evolucao', 7);
      expect(await screen.findByText('Seu ritmo está bem acima do habitual. Converse com seu treinador.')).toBeTruthy();
      await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' }));
      expect(await screen.findByText('Peso atual')).toBeTruthy();
      // A's stored copies exist on the device when B arrives
      expect(await getResponse(mockDb, '7', 'charts:calories-over-time:30')).not.toBeNull();
      expect(await getResponse(mockDb, '7', 'body-composition:history')).not.toBeNull();

      sessionManager.end('user');
      await first.unmount();
      expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

      for (const mock of [loadMock, intensityMock, weeklyMock, historyMock]) mock.mockRejectedValue(new AppApiError('network'));
      await open('/evolucao', 8);

      await fireEvent.press(await screen.findByRole('button', { name: 'Ver intensidade e semanas' }));
      expect(await screen.findAllByText('Não foi possível carregar este gráfico.')).toHaveLength(3);
      expect(screen.queryByText('Seu ritmo está bem acima do habitual. Converse com seu treinador.')).toBeNull();
      expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();
      await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' }));
      expect(await screen.findByText('Não foi possível carregar as medições.')).toBeTruthy();
      expect(screen.queryByText('Peso atual')).toBeNull();
      expect(screen.queryByText('72,5 kg')).toBeNull();
      expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();
    } finally {
      queryClient.setDefaultOptions({});
    }
  });
});

describe('EVO-12, EVO-14, EVO-15: registering from Corpo', () => {
  const openForm = async () => {
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar medição' }));
  };

  it('opens the form with today, sends once, closes with "Medição registrada." and reloads the history', async () => {
    createMock.mockResolvedValue(undefined);
    await openForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Outra data, gordura, cintura e bioimpedância' }));
    expect(chosenDate()).toBe('2026-12-04');
    historyMock.mockClear();
    historyMock.mockResolvedValue(oneMeasurement);

    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '72,5');
    await fireEvent.press(screen.getByRole('button', { name: /^Salvar (medição|[\d,]+ kg)$/ }));

    expect(await screen.findByText('Medição registrada.')).toBeTruthy();
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock).toHaveBeenCalledWith({ measurement_date: '2026-12-04', weight: 72.5 });
    expect(screen.queryByLabelText('Peso (kg)')).toBeNull();
    expect(await screen.findByText('Peso atual')).toBeTruthy();
    expect(historyMock).toHaveBeenCalledTimes(1);
  });

  it('an invalid value shows the error and sends nothing', async () => {
    await openForm();

    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '0');
    await fireEvent.press(screen.getByRole('button', { name: /^Salvar (medição|[\d,]+ kg)$/ }));

    expect(screen.getByText('O peso deve ser maior que 0 e até 500 kg.')).toBeTruthy();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('offline the save button is disabled and says why', async () => {
    await openForm();
    mockOnline = false;
    await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' })); // forces a render with the new connection state
    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar medição' }));

    expect(screen.getByText('Registrar precisa de internet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Salvar (medição|[\d,]+ kg)$/ }).props.accessibilityState.disabled).toBe(true);
  });

  it('"Fechar" returns to Corpo without a call', async () => {
    await openForm();

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));

    expect(await screen.findByText('Nenhuma medição registrada ainda.')).toBeTruthy();
    expect(createMock).not.toHaveBeenCalled();
  });
});

describe('ECL-08..14: editing and deleting from Corpo', () => {
  const edited: BodyHistory = {
    ...oneMeasurement,
    measurements: [{ ...oneMeasurement.measurements[0], weight: 71.5 }],
    latest_weight: 71.5,
  };
  const ROW = 'Editar medição de 04/12/2026';
  const GONE = 'Esta medição não existe mais. Atualize a lista.';
  const openEdit = async () => {
    historyMock.mockResolvedValue(oneMeasurement);
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' }));
    await fireEvent.press(await screen.findByRole('button', { name: ROW }));
  };

  it('opens filled, saves only the change, says "Medição atualizada." and shows the reloaded list', async () => {
    updateMock.mockResolvedValue(undefined);
    await openEdit();
    expect(chosenDate()).toBe('2026-12-04');
    expect(screen.getByLabelText('Peso (kg)').props.value).toBe('72,5');
    historyMock.mockResolvedValue(edited);

    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '71,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Medição atualizada.')).toBeTruthy();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Medição atualizada.');
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(updateMock).toHaveBeenCalledWith(1, { weight: 71.5, bmi: null });
    expect(screen.queryByText('Editar medição')).toBeNull();
    await waitFor(() => expect(screen.getAllByText('71,5 kg')).toHaveLength(2));
    expect(screen.queryByText('72,5 kg')).toBeNull();
    expect(await getResponse(mockDb, '7', 'body-composition:history')).toMatchObject({ body: edited });
    // The form that closed released the selector.
    expect(tabsDisabled()).toEqual([false, false, false]);
  });

  it('deletes after the confirmation: "Medição excluída." and the row is gone', async () => {
    deleteMock.mockResolvedValue(undefined);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await openEdit();
    historyMock.mockResolvedValue(emptyHistory);

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir medição' }));
    expect(deleteMock).not.toHaveBeenCalled();
    await act(async () => alert.mock.calls[0][2]![1].onPress!());

    expect(await screen.findByText('Medição excluída.')).toBeTruthy();
    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith(1);
    expect(await screen.findByText('Nenhuma medição registrada ainda.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: ROW })).toBeNull();
    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.queryByText(GONE)).toBeNull();
  });

  it('a 404 closes the form with the message and reloads the history', async () => {
    updateMock.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await openEdit();
    historyMock.mockResolvedValue(emptyHistory);

    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '71,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText(GONE)).toBeTruthy();
    expect(await screen.findByText('Nenhuma medição registrada ainda.')).toBeTruthy();
    expect(screen.queryByText('Editar medição')).toBeNull();
  });

  it('closes the form when a reload no longer has the measurement', async () => {
    await openEdit();
    historyMock.mockResolvedValue(emptyHistory);

    await act(async () => {
      control().props.onRefresh();
    });

    expect(await screen.findByText(GONE)).toBeTruthy();
    expect(screen.queryByText('Editar medição')).toBeNull();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('a stored copy without the measurement does not prove it is gone: the form stays', async () => {
    await openEdit();
    // The stored copy is written after the answer. An async `waitFor` here would overlap the act of the next step.
    await act(async () => undefined);
    expect(await getResponse(mockDb, '7', 'body-composition:history')).not.toBeNull();
    await putResponse(mockDb, '7', 'body-composition:history', emptyHistory, Date.now());
    historyMock.mockRejectedValue(new AppApiError('network'));

    await act(async () => {
      control().props.onRefresh();
    });

    expect(await screen.findByText(/^Atualizado há/)).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Editar medição' })).toBeTruthy();
    expect(screen.queryByText(GONE)).toBeNull();
  });

  it('opening and closing a form goes back to the top of the screen', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (to: object) => void }, 'scrollTo');
    historyMock.mockResolvedValue(oneMeasurement);
    await open();
    await screen.findByText('Seu ritmo está equilibrado.');
    await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' }));
    const row = await screen.findByRole('button', { name: ROW });
    const top = { y: 0, animated: false };

    scrollTo.mockClear();
    await fireEvent.press(row);
    expect(scrollTo).toHaveBeenCalledWith(top);

    scrollTo.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(scrollTo).toHaveBeenCalledWith(top);
  });

  it('saving writes none of the values to the console (ECL-15)', async () => {
    updateMock.mockResolvedValue(undefined);
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      jest.spyOn(console, method).mockImplementation(() => undefined),
    );
    await openEdit();

    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '71,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));
    await screen.findByText('Medição atualizada.');

    expect(JSON.stringify(spies.flatMap((spy) => spy.mock.calls))).not.toMatch(/71[.,]5/);
  });

  it('UXS-32: a new measurement opened after an edit starts from the last weight, not from the edit', async () => {
    await openEdit();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Registrar medição' }));

    expect(screen.getByRole('button', { name: /^Salvar [\d,]+ kg$/ })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Outra data, gordura, cintura e bioimpedância' }));
    expect(chosenDate()).toBe('2026-12-04');
    expect(screen.queryByRole('button', { name: 'Excluir medição' })).toBeNull();
  });

  const TABS = ['Cargas', 'Esforço', 'Corpo'];
  const tabsDisabled = () => TABS.map((name) => screen.getByRole('tab', { name }).props.accessibilityState.disabled);

  it.each([
    ['save', 'Editar medição', 'Não foi possível salvar as alterações. Tente de novo.'],
    ['delete', 'Editar medição', 'Não foi possível excluir a medição. Tente de novo.'],
    ['register', 'Registrar medição', 'Não foi possível registrar a medição. Tente de novo.'],
  ])('while a %s runs, neither the selector nor the Android back leaves the form', async (action, title, failure) => {
    let fail!: () => void;
    const call = new Promise<never>((_, reject) => {
      fail = () => reject(new AppApiError('network'));
    });
    const mock = { save: updateMock, delete: deleteMock, register: createMock }[action]!;
    mock.mockReturnValue(call);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() });
    await openEdit();
    if (action === 'register') {
      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Registrar medição' }));
    }
    // The new form closes by "Fechar", the edit one by "Cancelar".
    const close = action === 'register' ? 'Fechar' : 'Cancelar';
    // A change first, so "Salvar alterações" would be enabled if the running call did not hold it.
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '71,5');
    if (action === 'delete') {
      await fireEvent.press(screen.getByRole('button', { name: 'Excluir medição' }));
      await act(async () => alert.mock.calls[0][2]![1].onPress!());
    } else {
      await fireEvent.press(
        screen.getByRole('button', { name: action === 'save' ? 'Salvar alterações' : /^Salvar (medição|[\d,]+ kg)$/ }),
      );
    }

    expect(tabsDisabled()).toEqual([true, true, true]);
    const isDisabled = (name: string) => screen.getByRole('button', { name }).props.accessibilityState.disabled;
    expect(isDisabled(close)).toBe(true);
    if (action === 'delete') expect(isDisabled('Salvar alterações')).toBe(true);
    for (const name of TABS) await fireEvent.press(screen.getByRole('tab', { name }));
    let handled: unknown;
    await act(async () => {
      handled = listen.mock.calls.at(-1)![1]({} as never);
    });
    expect(handled).toBe(true);
    expect(screen.getByRole('header', { name: title })).toBeTruthy();

    await act(async () => {
      fail();
    });

    expect(await screen.findByText(failure)).toBeTruthy();
    expect(mock).toHaveBeenCalledTimes(1);
    expect(tabsDisabled()).not.toContain(true);
  });

  it('the Android system back closes the open form and is not listened to once it is closed', async () => {
    const remove = jest.fn();
    const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove });
    await openEdit();
    const handler = listen.mock.calls.at(-1)![1];

    let handled: unknown;
    await act(async () => {
      handled = handler({} as never);
    });

    expect(handled).toBe(true);
    expect(await screen.findByRole('button', { name: ROW })).toBeTruthy();
    expect(screen.queryByText('Editar medição')).toBeNull();
    expect(remove).toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });
});
