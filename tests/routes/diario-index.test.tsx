import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, router, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { AppApiError } from '@/services/api/errors';
import { getCalendarMonth, getCycleTrainings, type CalendarMonth, type CycleTrainings } from '@/services/endpoints/diary';
import { migrate } from '@/services/local-store/migrations';
import { putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

const APP_DIR = path.resolve(__dirname, '../../src/app');
// Local noon, so the local calendar date is 2026-12-04 in any time zone.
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
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getCalendarMonth: jest.fn(),
  getCycleTrainings: jest.fn(),
}));

const getMonth = jest.mocked(getCalendarMonth);
const getCycles = jest.mocked(getCycleTrainings);

const december: CalendarMonth = {
  days: [
    { date: '2026-12-02', scheduled_training: 'Treino A', intensity_zone: 'Zona 3' },
    { date: '2026-12-09', scheduled_training: 'Treino B' },
  ],
  summary: { total_days_scheduled: 8, total_activities: 5 },
};
const november: CalendarMonth = { days: [{ date: '2026-11-03', scheduled_training: 'Treino N' }], summary: { total_days_scheduled: 3, total_activities: 1 } };
const october: CalendarMonth = { days: [{ date: '2026-10-05', scheduled_training: 'Treino O' }], summary: { total_days_scheduled: 2, total_activities: 0 } };

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [
      {
        template_id: 5,
        name: 'Treino A',
        level: 2,
        frequency: null,
        exercise_count: 8,
        scheduled_count: 2,
        scheduled_dates: [
          { date: '2026-12-02', has_executions: true, completed: true },
          { date: '2026-12-09', has_executions: false, completed: false },
        ],
      },
    ],
  },
];

// Stands in for the day screen (its own tests are separate): shows the params it receives.
function DayStub() {
  return <Text testID="day-params">{JSON.stringify(useLocalSearchParams())}</Text>;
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
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout, '(tabs)/diario/[date]': DayStub } }, { initialUrl: '/diario' });
}

function monthByArgs(year: number, month: number): Promise<CalendarMonth> {
  if (year === 2026 && month === 12) return Promise.resolve(december);
  if (year === 2026 && month === 11) return Promise.resolve(november);
  if (year === 2026 && month === 10) return Promise.resolve(october);
  return Promise.reject(new AppApiError('http', { status: 404 }));
}

const checks = () => screen.queryAllByTestId('day-check', { includeHiddenElements: true });

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockOnline = true;
  getMonth.mockReset();
  getCycles.mockReset();
  getMonth.mockImplementation(monthByArgs);
  getCycles.mockResolvedValue(cycles);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  client.clear(); // drops gc and retry timers, so no worker keeps one alive
  jest.useRealTimers();
  mockDb.close();
});

describe('DIARY-01, DIARY-02, DIARY-10: opens on the current month', () => {
  it('loads the month of today (local date) and shows header, grid marks and summary', async () => {
    await open();

    expect(await screen.findByText('Dezembro de 2026')).toBeTruthy();
    expect(await screen.findByText('Treinos agendados: 8')).toBeTruthy();
    expect(getMonth).toHaveBeenCalledWith(2026, 12);
    expect(screen.getByText('Atividades: 5')).toBeTruthy();
    expect(screen.getByText('Z3')).toBeTruthy();
    expect(screen.getAllByTestId('day-dot')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'sexta-feira, 4 de dezembro de 2026, hoje' })).toBeTruthy();
    expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();
  });

  it('shows the offline banner only without a connection', async () => {
    mockOnline = false;
    await open();
    await screen.findByText('Dezembro de 2026');

    expect(screen.getByText(/^Sem conexão\. Seus registros/)).toBeTruthy();
  });
});

describe('DIARY-04: changing the month', () => {
  it('"Mês anterior" loads and shows November', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Mês anterior' }));

    expect(await screen.findByText('Novembro de 2026')).toBeTruthy();
    expect(await screen.findByText('Treinos agendados: 3')).toBeTruthy();
    expect(getMonth).toHaveBeenCalledWith(2026, 11);
    expect(screen.queryByText('Treinos agendados: 8')).toBeNull();
  });

  it('a late answer of another month never replaces the chosen one', async () => {
    let resolveNovember: (value: CalendarMonth) => void = () => undefined;
    getMonth.mockImplementation((year, month) =>
      year === 2026 && month === 11 ? new Promise<CalendarMonth>((resolve) => (resolveNovember = resolve)) : monthByArgs(year, month),
    );
    await open();
    await screen.findByText('Treinos agendados: 8');

    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));
    await screen.findByText('Novembro de 2026');
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(await screen.findByText('Treinos agendados: 2')).toBeTruthy();

    await act(async () => resolveNovember(november));

    expect(screen.getByText('Outubro de 2026')).toBeTruthy();
    expect(screen.getByText('Treinos agendados: 2')).toBeTruthy();
    expect(screen.queryByText('Treinos agendados: 3')).toBeNull();
  });
});

describe('DIARY-11: tapping a day', () => {
  it('navigates to diario/<date> with the date as the only parameter', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'quarta-feira, 2 de dezembro de 2026, Treino A, Treino concluído, Zona 3' }));

    expect(screen).toHavePathname('/diario/2026-12-02');
    expect(JSON.parse(screen.getByTestId('day-params').props.children)).toEqual({ date: '2026-12-02' });
  });
});

describe('DIARY-12, DIARY-36: month failure', () => {
  it('without a stored copy shows the error and "Tentar de novo" instead of the grid, keeping header and month buttons', async () => {
    getMonth.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await open();

    expect(await screen.findByText('Não foi possível carregar o mês. Tente de novo.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.getByText('Dezembro de 2026')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeTruthy();
    expect(screen.queryByText('Dom')).toBeNull();
    expect(screen.queryByText(/^Treinos agendados/)).toBeNull();
  });

  it('"Tentar de novo" loads the month again and shows the grid', async () => {
    getMonth.mockRejectedValueOnce(new AppApiError('http', { status: 400 }));
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Treinos agendados: 8')).toBeTruthy();
    expect(screen.queryByText('Não foi possível carregar o mês. Tente de novo.')).toBeNull();
  });

  it('the error panel still lets the student move to another month', async () => {
    getMonth.mockImplementation((year, month) => (month === 12 ? Promise.reject(new AppApiError('http', { status: 400 })) : monthByArgs(year, month)));
    await open();
    await screen.findByText('Não foi possível carregar o mês. Tente de novo.');

    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));

    expect(await screen.findByText('Treinos agendados: 3')).toBeTruthy();
  });

  it('with a stored copy shows the grid and "Atualizado há", not the error', async () => {
    await putResponse(mockDb, '7', 'calendar:2026-12', december, NOW.getTime() - 3 * 60_000);
    getMonth.mockRejectedValue(new AppApiError('network'));
    await open();

    expect(await screen.findByText('Atualizado há 3 min')).toBeTruthy();
    expect(screen.getByText('Treinos agendados: 8')).toBeTruthy();
    expect(screen.getByText('Z3')).toBeTruthy();
    expect(screen.queryByText('Não foi possível carregar o mês. Tente de novo.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});

describe('DIARY-06, DIARY-13: concluded dates', () => {
  it('marks the concluded date with the check', async () => {
    await open();
    await screen.findByText('Treinos agendados: 8');

    await waitFor(() => expect(checks()).toHaveLength(1));
    expect(screen.getByRole('button', { name: 'quarta-feira, 2 de dezembro de 2026, Treino A, Treino concluído, Zona 3' })).toBeTruthy();
  });

  it('DONE-06: marks a date the calendar records as completed, with no active cycle', async () => {
    getCycles.mockResolvedValue([]);
    getMonth.mockResolvedValue({ days: [{ date: '2026-12-02', scheduled_training: 'Treino A', completed: true }] });
    await open();

    await waitFor(() => expect(checks()).toHaveLength(1));
    expect(screen.getByRole('button', { name: /2 de dezembro de 2026, Treino A, Treino concluído/ })).toBeTruthy();
  });

  it('a failed cycle-trainings shows the grid without checks and without an error message', async () => {
    getCycles.mockRejectedValue(new AppApiError('http', { status: 500 }));
    await open();
    await screen.findByText('Treinos agendados: 8');
    await waitFor(() => expect(getCycles).toHaveBeenCalled());

    expect(checks()).toHaveLength(0);
    expect(screen.getAllByTestId('day-dot')).toHaveLength(2);
    expect(screen.getByText('Z3')).toBeTruthy();
    expect(screen.queryByText(/Não foi possível/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('cycle-trainings without scheduled_dates shows no checks and no message', async () => {
    getCycles.mockResolvedValue([{ ...cycles[0], trainings: [{ ...cycles[0].trainings[0], scheduled_dates: undefined }] }]);
    await open();
    await screen.findByText('Treinos agendados: 8');
    await waitFor(() => expect(getCycles).toHaveBeenCalled());

    expect(checks()).toHaveLength(0);
    expect(screen.queryByText(/Não foi possível/)).toBeNull();
  });
});

describe('DIARY-06: focus reloads cycle-trainings', () => {
  it('coming back from a day loads cycle-trainings again', async () => {
    await open();
    await screen.findByText('Treinos agendados: 8');
    await waitFor(() => expect(checks()).toHaveLength(1));
    expect(getCycles).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'quarta-feira, 2 de dezembro de 2026, Treino A, Treino concluído, Zona 3' }));
    expect(screen).toHavePathname('/diario/2026-12-02');
    await act(async () => router.back());

    await waitFor(() => expect(getCycles).toHaveBeenCalledTimes(2));
    expect(screen).toHavePathname('/diario');
  });
});

describe('DIARY-27: Calendário | Progressão', () => {
  const tab = (name: string) => screen.getByRole('tab', { name });

  it('starts on the calendar and switches to the progression list and back, keeping the chosen month', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Mês anterior' }));
    await screen.findByText('Novembro de 2026');
    expect(tab('Calendário').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));

    await fireEvent.press(tab('Progressão'));
    expect(await screen.findByText('Ciclo Força')).toBeTruthy();
    expect(screen.getByText('01/12/2026 a 31/12/2026')).toBeTruthy();
    expect(screen.getByText('Treino A — 1 de 2 concluídos')).toBeTruthy();
    expect(screen.queryByText('Novembro de 2026')).toBeNull();
    expect(tab('Progressão').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));

    await fireEvent.press(tab('Calendário'));
    expect(await screen.findByText('Novembro de 2026')).toBeTruthy();
    expect(screen.getByText('Treinos agendados: 3')).toBeTruthy();
  });

  it('shows the error state with "Tentar de novo" when cycle-trainings fails without a copy', async () => {
    getCycles.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await open();
    await fireEvent.press(await screen.findByRole('tab', { name: 'Progressão' }));

    expect(await screen.findByText('Não foi possível carregar a progressão. Tente de novo.')).toBeTruthy();
    getCycles.mockResolvedValue(cycles);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Ciclo Força')).toBeTruthy();
  });

  it('shows "Atualizado há" for cycle-trainings read from the stored copy', async () => {
    await putResponse(mockDb, '7', 'cycle-trainings', cycles, NOW.getTime() - 5 * 60_000);
    getCycles.mockRejectedValue(new AppApiError('network'));
    await open();
    await fireEvent.press(await screen.findByRole('tab', { name: 'Progressão' }));

    expect(await screen.findByText('Ciclo Força')).toBeTruthy();
    expect(screen.getByText('Atualizado há 5 min')).toBeTruthy();
  });
});
