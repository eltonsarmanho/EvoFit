import fs from 'fs';
import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from 'expo-router';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { BodyView, EMPTY_BODY_TEXT } from '@/features/evolution/components/body-view';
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

jest.mock('@/services/endpoints/profile', () => ({
  ...jest.requireActual('@/services/endpoints/profile'),
  getProfile: jest.fn().mockResolvedValue({
    name: 'Aluno',
    email: 'aluno@exemplo.com',
    birthdate: '1990-05-10',
    gender: 'M',
    height: 173,
    weight: 71.5,
  }),
}));

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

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

  it('draws the figure from the newest measurement with composition, classified by the profile (BFIG-01)', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });

    expect(await screen.findByText('Composição corporal')).toBeTruthy();
    expect(screen.getByText('Medição de 01/12/2026, 71,5 kg')).toBeTruthy();
    expect(
      await screen.findByLabelText('Gordura corporal, 18,2%, Normal, faixa normal: 8,0% a 19,9%'),
    ).toBeTruthy();
  });

  it('shows weight and fat in one card that opens their history, with no chart here (BFIG-09)', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });

    const card = await screen.findByRole('button', {
      name: 'Peso atual 71,5 kg, +1,5 kg · subindo. Gordura 18,2%.',
    });
    expect(card.props.accessibilityHint).toBe('Abre o histórico em gráfico');
    expect(screen.queryByRole('image', { name: /^Peso / })).toBeNull();
    await fireEvent.press(card);
    expect(router.push).toHaveBeenCalledWith('/peso-gordura');
  });

  it('dates the fat on the card when it is not of the same day as the weight', async () => {
    history.mockResolvedValue(body([m(1, '2026-10-05', 84, { body_fat_percentage: 23.8 }), m(2, '2026-12-14', 81.9)]));
    await render(<Harness />, { wrapper });

    expect(await screen.findByRole('button', { name: 'Peso atual 81,9 kg. Gordura 23,8% em 05/10.' })).toBeTruthy();
  });

  it('shows no figure when no measurement has composition', async () => {
    history.mockResolvedValue(body([m(1, '2026-12-01', 70)]));
    await render(<Harness />, { wrapper });
    await screen.findByText('01/12/2026');
    expect(screen.queryByText('Composição corporal')).toBeNull();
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

  it('keeps a measurement without weight in the list (EVO-11)', async () => {
    history.mockResolvedValue(three);
    await render(<Harness />, { wrapper });
    await screen.findByText('15/11/2026');

    expect(screen.getByText('Sem peso')).toBeTruthy();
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

  it('without any weight there is no summary, only the list and the way to the history', async () => {
    history.mockResolvedValue(body([m(1, '2026-12-01', null, { waist_circumference: 80 })]));
    await render(<Harness />, { wrapper });

    expect(await screen.findByText('01/12/2026')).toBeTruthy();
    expect(screen.queryByText('Peso atual')).toBeNull();
    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.getByRole('button', { name: 'Peso e gordura' })).toBeTruthy();
  });

  it('without latest_weight the current weight is the latest weight of the list, whatever the order', async () => {
    history.mockResolvedValue(body([m(2, '2026-12-01', 71.5), m(1, '2026-11-01', 70), m(3, '2026-12-05', null)], { latest_weight: null }));
    await render(<Harness />, { wrapper });

    await screen.findByText('Peso atual');
    expect(screen.getAllByText('71,5 kg')).toHaveLength(2);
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
