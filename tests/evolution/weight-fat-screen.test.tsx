import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { WEIGHT_FAT_COPY, WeightFatScreen } from '@/features/evolution/components/weight-fat-screen';
import { formatDate } from '@/features/evolution/domain/format';
import { getBodyHistory, type BodyHistory, type Measurement } from '@/services/endpoints/body-composition';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/components/navigation/stack-header', () => ({ StackHeader: () => null }));
jest.mock('@/services/endpoints/body-composition', () => ({
  ...jest.requireActual('@/services/endpoints/body-composition'),
  getBodyHistory: jest.fn(),
}));

const history = jest.mocked(getBodyHistory);
const m = (id: number, date: string, weight: number | null, fat: number | null = null): Measurement => ({
  id,
  measurement_date: date,
  weight,
  body_fat_percentage: fat,
});
const body = (measurements: Measurement[]): BodyHistory => ({
  total: measurements.length,
  measurements,
  weight_trend: null,
  latest_weight: null,
  weight_change: null,
});

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient();
  history.mockReset();
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

describe('WeightFatScreen (BFIG-10)', () => {
  it('draws weight and body fat on the same dates, each with its unit, and lists the values', async () => {
    // The first measurement has no body fat: its chart still starts on the same day as the weight's.
    history.mockResolvedValue(body([m(1, '2026-10-01', 84), m(2, '2026-11-01', 83, 21.4), m(3, '2026-12-14', 81.9, 19.6)]));
    await render(<WeightFatScreen />, { wrapper });

    expect(await screen.findByRole('image', { name: 'Peso de 01/10 a 14/12: mínimo 81,9 kg, máximo 84,0 kg, último 81,9 kg.' })).toBeTruthy();
    expect(screen.getByRole('image', { name: 'Gordura corporal de 01/11 a 14/12: mínimo 19,6%, máximo 21,4%, último 19,6%.' })).toBeTruthy();
    // Both charts write the same first and last day, though the fat one has no value on the first.
    const axis = screen
      .getAllByTestId('x-label', { includeHiddenElements: true })
      .map((node) => (node.children[0] as unknown as { props: { content: string } }).props.content);
    expect(axis).toEqual(['01/10', '14/12', '01/10', '14/12']);
    expect(screen.getByText('Medido em 14/12/2026. Em 01/10/2026 era 84,0 kg.')).toBeTruthy();
    expect(screen.getByText('Medido em 14/12/2026. Em 01/11/2026 era 21,4%.')).toBeTruthy();
    expect(screen.getByText('81,9 kg · 19,6% de gordura')).toBeTruthy();
    expect(screen.getByText('84,0 kg · sem gordura')).toBeTruthy();
    expect(screen.getByText(WEIGHT_FAT_COPY.scales)).toBeTruthy();
    expect(screen.queryByText(/mais recentes/)).toBeNull();
  });

  it('says why there is no fat chart, without speaking of two charts', async () => {
    history.mockResolvedValue(body([m(1, '2026-12-01', 70)]));
    await render(<WeightFatScreen />, { wrapper });

    expect(await screen.findByText(WEIGHT_FAT_COPY.noFat)).toBeTruthy();
    expect(screen.getByText('Medido em 01/12/2026.')).toBeTruthy();
    expect(screen.queryByText(WEIGHT_FAT_COPY.scales)).toBeNull();
  });

  it('dates the last fat when it is older than the last weight', async () => {
    history.mockResolvedValue(body([m(1, '2026-10-05', 84, 23.8), m(2, '2026-12-14', 81.9)]));
    await render(<WeightFatScreen />, { wrapper });
    expect(await screen.findByText('Medido em 05/10/2026.')).toBeTruthy();
  });

  it('says that older measurements are left out when the read comes full', async () => {
    // What the server answers: at most the 50 asked for, and `total` counting those.
    const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    history.mockResolvedValue(body(Array.from({ length: 50 }, (_, i) => m(i + 1, day(i), 70))));
    await render(<WeightFatScreen />, { wrapper });
    expect(await screen.findByText('Só as 50 medições mais recentes aparecem.')).toBeTruthy();
  });

  it('leaves a measurement without weight out of the chart but in the values (EVO-11)', async () => {
    history.mockResolvedValue(body([m(1, '2026-11-01', 70), m(3, '2026-12-01', 71.5), m(2, '2026-11-15', null)]));
    await render(<WeightFatScreen />, { wrapper });

    await screen.findByRole('image', { name: 'Peso de 01/11 a 01/12: mínimo 70,0 kg, máximo 71,5 kg, último 71,5 kg.' });
    expect(screen.getAllByTestId('point-Peso (kg)')).toHaveLength(2);
    expect(screen.getByText('sem peso · sem gordura')).toBeTruthy();
  });

  it('a single weight draws its point and the text', async () => {
    history.mockResolvedValue(body([m(1, '2026-12-01', 72.5)]));
    await render(<WeightFatScreen />, { wrapper });

    expect(await screen.findByLabelText('Peso em 01/12: 72,5 kg.')).toBeTruthy();
    expect(screen.queryByTestId('line-Peso (kg)')).toBeNull();
  });

  it('draws at most 120 points of the series and keeps the first and last day (EVO-23)', async () => {
    const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    history.mockResolvedValue(body(Array.from({ length: 200 }, (_, i) => m(i + 1, day(i), 70 + i / 100))));
    await render(<WeightFatScreen />, { wrapper });

    await screen.findByText('Valores');
    expect(screen.getAllByTestId('point-Peso (kg)')).toHaveLength(120);
    const axis = screen
      .getAllByTestId('x-label', { includeHiddenElements: true })
      .map((node) => (node.children[0] as unknown as { props: { content: string } }).props.content);
    expect(axis).toEqual([formatDate(day(0)), formatDate(day(199))]);
  });

  it('says there is nothing yet', async () => {
    history.mockResolvedValue(body([]));
    await render(<WeightFatScreen />, { wrapper });
    expect(await screen.findByText(WEIGHT_FAT_COPY.empty)).toBeTruthy();
    expect(screen.queryByRole('image')).toBeNull();
  });
});
