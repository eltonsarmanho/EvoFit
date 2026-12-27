import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { example } from '@/features/evolution/lab/lab-data';
import { LabScreen } from '@/features/evolution/lab/lab-screen';
import { AppApiError } from '@/services/api/errors';
import { getIntensity, getLoadSeries, getWeeklyLoad } from '@/services/endpoints/charts';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/services/endpoints/charts', () => ({
  ...jest.requireActual('@/services/endpoints/charts'),
  getLoadSeries: jest.fn(),
  getIntensity: jest.fn(),
  getWeeklyLoad: jest.fn(),
}));

const loadMock = jest.mocked(getLoadSeries);
const intensityMock = jest.mocked(getIntensity);
const weeklyMock = jest.mocked(getWeeklyLoad);

let client: QueryClient;

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } });
  loadMock.mockReset().mockImplementation(async (days) => example('regular', days).load);
  intensityMock.mockReset().mockImplementation(async (days) => example('regular', days).intensity);
  weeklyMock.mockReset().mockImplementation(async (days) => example('regular', days).weekly);
});

afterEach(() => {
  client.clear();
  mockDb.close();
});

const open = () =>
  render(
    <QueryClientProvider client={client}>
      <LabScreen />
    </QueryClientProvider>,
  );

const tab = (name: string) => screen.getByRole('tab', { name });

describe('design lab screen (EVI-02..04)', () => {
  it('walks the three charts and the three alternatives of each over example data', async () => {
    await open();
    for (const [chart, names] of [
      ['Ritmo', ['A. Recente x habitual', 'B. Escala de ritmo', 'C. Área dia a dia']],
      ['Intensidade', ['A. Barra inteira', 'B. Escada de esforço', 'C. Três grupos']],
      ['Semanas', ['A. Colunas por zona', 'B. Total por semana', 'C. Lista de semanas']],
    ] as const) {
      await fireEvent.press(tab(chart));
      for (const [i, name] of names.entries()) {
        await fireEvent.press(tab(['A', 'B', 'C'][i]));
        expect(screen.getByText(name)).toBeTruthy();
        expect(screen.getByText('Dados de exemplo · últimos 30 dias')).toBeTruthy();
      }
    }
    expect(loadMock).not.toHaveBeenCalled();
  });

  it('draws the reads of the student under "Meus dados"', async () => {
    await open();
    await fireEvent.press(tab('Meus dados'));
    expect(await screen.findByText('Últimos 7 dias')).toBeTruthy();
    expect(screen.queryByText(/Dados de exemplo/)).toBeNull();
    expect(loadMock).toHaveBeenCalledWith(30);
    expect(loadMock).toHaveBeenCalledWith(90);
  });

  it('offers another try when a read of the student fails without a stored copy', async () => {
    loadMock.mockRejectedValue(new AppApiError('http', { status: 500 }));
    await open();
    await fireEvent.press(tab('Meus dados'));
    expect(await screen.findByText('Não foi possível carregar este gráfico.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});
