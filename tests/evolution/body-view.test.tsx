import fs from 'fs';
import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { BodyView, EMPTY_BODY_TEXT } from '@/features/evolution/components/body-view';
import { formatDate } from '@/features/evolution/domain/format';
import { useBodyHistory } from '@/features/evolution/queries';
import { AppApiError } from '@/services/api/errors';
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
jest.mock('@/services/endpoints/body-composition', () => ({
  ...jest.requireActual('@/services/endpoints/body-composition'),
  getBodyHistory: jest.fn(),
}));

const history = jest.mocked(getBodyHistory);
const onRegister = jest.fn();
const onEdit = jest.fn();

const m = (id: number, date: string, weight: number | null, extra: Partial<Measurement> = {}): Measurement => ({
  id,
  measurement_date: date,
  weight,
  body_fat_percentage: null,
  muscle_mass: null,
  waist_circumference: null,
  ...extra,
});
const body = (measurements: Measurement[], extra: Partial<BodyHistory> = {}): BodyHistory => ({
  total: measurements.length,
  measurements,
  weight_trend: null,
  latest_weight: null,
  weight_change: null,
  ...extra,
});

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
function Harness() {
  return <BodyView read={useBodyHistory()} onRegister={onRegister} onEdit={onEdit} />;
}

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient();
  history.mockReset();
  onRegister.mockReset();
  onEdit.mockReset();
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

describe('BodyView with data (EVO-08, EVO-09, EVO-11)', () => {
  const three = body(
    [
      m(1, '2026-11-01', 70),
      m(3, '2026-12-01', 71.5, { body_fat_percentage: 18.2, muscle_mass: 33.1, waist_circumference: 80 }),
      m(2, '2026-11-15', null),
    ],
    { weight_trend: 'up', latest_weight: 71.5, weight_change: 1.5 },
  );

  it('shows the current weight, the change since the first measurement and the trend in pt-BR', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });

    expect(await screen.findByText('Peso atual')).toBeTruthy();
    // the big number and the row of the same day both read 71,5 kg
    expect(screen.getAllByText('71,5 kg')).toHaveLength(2);
    expect(screen.getByText('+1,5 kg · subindo')).toBeTruthy();
  });

  it('shows a loss with the minus sign and a steady weight as stable', async () => {
    history.mockResolvedValue(body([m(1, '2026-12-01', 70)], { weight_trend: 'down', latest_weight: 70, weight_change: -2 }));
    await render(<Harness />, { wrapper });
    expect(await screen.findByText('−2,0 kg · descendo')).toBeTruthy();
  });

  it('lists latest first however the response is ordered, with the values that exist', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });
    await screen.findByText('01/12/2026');

    const dates = screen.getAllByText(/^\d{2}\/\d{2}\/\d{4}$/).map((node) => node.props.children);
    expect(dates).toEqual(['01/12/2026', '15/11/2026', '01/11/2026']);
    expect(screen.getByText('Gordura 18,2% · Massa muscular 33,1 kg · Cintura 80,0 cm')).toBeTruthy();
  });

  it('keeps a measurement without weight in the list but out of the chart', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });
    await screen.findByText('15/11/2026');

    expect(screen.getByText('Sem peso')).toBeTruthy();
    expect(screen.getByRole('image').props.accessibilityLabel).toBe(
      'Peso de 01/11 a 01/12: mínimo 70,0 kg, máximo 71,5 kg, último 71,5 kg.',
    );
    expect(screen.getAllByTestId('point-Peso (kg)')).toHaveLength(2);
  });

  it('makes every row a button "Editar medição de {data}" that still reads all its values (ECL-08)', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });

    const row = await screen.findByRole('button', { name: 'Editar medição de 01/12/2026' });
    expect(row.props.accessibilityValue.text).toBe(
      'Medição de 01/12/2026: peso 71,5 kg, gordura 18,2%, massa muscular 33,1 kg, cintura 80,0 cm.',
    );
    expect(screen.getByRole('button', { name: 'Editar medição de 15/11/2026' }).props.accessibilityValue.text).toBe(
      'Medição de 15/11/2026: sem valores.',
    );
    expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('a tap on a row hands that measurement to the edit form (ECL-08)', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });

    await fireEvent.press(await screen.findByRole('button', { name: 'Editar medição de 01/11/2026' }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(three.measurements[0]);
  });

  it('without any weight there is no summary and no chart, only the list', async () => {
    history.mockResolvedValue(body([m(1, '2026-12-01', null, { waist_circumference: 80 })]));
    await render(<Harness />, { wrapper });

    expect(await screen.findByText('01/12/2026')).toBeTruthy();
    expect(screen.queryByText('Peso atual')).toBeNull();
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('a single weight draws its point and the text', async () => {
    history.mockResolvedValue(body([m(1, '2026-12-01', 72.5)], { latest_weight: 72.5 }));
    await render(<Harness />, { wrapper });

    expect(await screen.findByLabelText('Peso em 01/12: 72,5 kg.')).toBeTruthy();
    expect(screen.queryByTestId('line-Peso (kg)')).toBeNull();
  });

  it('without latest_weight the current weight is the latest weight of the list, whatever the order', async () => {
    history.mockResolvedValue(body([m(2, '2026-12-01', 71.5), m(1, '2026-11-01', 70), m(3, '2026-12-05', null)], { latest_weight: null }));
    await render(<Harness />, { wrapper });

    await screen.findByText('Peso atual');
    expect(screen.getAllByText('71,5 kg')).toHaveLength(2);
  });

  it('draws at most 120 points of the weight series and keeps the last measurement (EVO-23)', async () => {
    const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    history.mockResolvedValue(body(Array.from({ length: 200 }, (_, i) => m(i + 1, day(i), 70 + i / 100))));
    await render(<Harness />, { wrapper });

    await screen.findByText('Peso atual');
    expect(screen.getAllByTestId('point-Peso (kg)')).toHaveLength(120);
    const labels = screen.getAllByTestId('x-label').map((node) => (node.children[0] as unknown as { props: { content: string } }).props.content);
    expect(labels).toEqual([formatDate(day(0)), formatDate(day(199))]);
  });

  it('"Registrar medição" opens the form', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });
    await screen.findByText('01/12/2026');

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar medição' }));

    expect(onRegister).toHaveBeenCalledTimes(1);
  });
});

describe('BodyView states (EVO-10)', () => {
  it('loading shows the indicator, with the register button already there', async () => {
    history.mockReturnValue(new Promise(() => undefined));
    await render(<Harness />, { wrapper });

    expect(screen.getByLabelText('Carregando medições')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Registrar medição' })).toBeTruthy();
  });

  it('no measurement shows the message and the register button, no chart', async () => {
    history.mockResolvedValue(body([]));
    await render(<Harness />, { wrapper });

    expect(await screen.findByText('Nenhuma medição registrada ainda.')).toBeTruthy();
    expect(EMPTY_BODY_TEXT).toBe('Nenhuma medição registrada ainda.');
    expect(screen.getByRole('button', { name: 'Registrar medição' })).toBeTruthy();
    expect(screen.queryByRole('image')).toBeNull();
  });

  it.each([
    ['a 404 (user not found)', new AppApiError('http', { status: 404 })],
    ['an invalid response', new AppApiError('invalid_response')],
  ])('%s is the error with "Tentar de novo", never the empty state', async (_name, error) => {
    history.mockRejectedValueOnce(error).mockResolvedValue(body([m(1, '2026-12-01', 70)], { latest_weight: 70 }));
    await render(<Harness />, { wrapper });

    expect(await screen.findByText('Não foi possível carregar as medições.')).toBeTruthy();
    expect(screen.queryByText(EMPTY_BODY_TEXT)).toBeNull();

    await fireEvent.press(screen.getByText('Tentar de novo'));

    expect(await screen.findByText('Peso atual')).toBeTruthy();
    expect(screen.queryByText('Não foi possível carregar as medições.')).toBeNull();
  });
});

describe('BodyView theme (EVO-21)', () => {
  it('takes colors from the theme tokens: no literal color in the source', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/evolution/components/body-view.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/(rgb|hsl)a?\(/);
    expect(source).toContain('useTheme');
  });
});
