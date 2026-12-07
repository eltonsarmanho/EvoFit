import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { GarminCard } from '@/features/garmin/components/garmin-card';
import { useGarminState, useGarminSync } from '@/features/garmin/sync';

let mockOnline = true;
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/features/garmin/sync', () => ({ useGarminState: jest.fn(), useGarminSync: jest.fn() }));

const state = jest.mocked(useGarminState);
const sync = jest.mocked(useGarminSync);
const NOW = Date.parse('2026-12-07T12:00:00Z');

const card = async (data: unknown, phase: ReturnType<typeof useGarminSync>['phase'] = 'idle') => {
  state.mockReturnValue({ data, dataUpdatedAt: NOW } as never);
  sync.mockReturnValue({ phase, newCount: 2 });
  await render(<GarminCard />);
};

beforeEach(() => {
  mockOnline = true;
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
});
afterEach(() => jest.restoreAllMocks());

const CONNECTED = { has_credentials: true, last_successful_sync: '2026-12-07T09:00:00Z' };

it.each([
  [undefined, 'idle', 'Toque para ver a conexão.'],
  [{ has_credentials: false }, 'idle', 'Conecte para ver seus treinos aqui.'],
  [{ has_credentials: true, needs_reauthentication: true }, 'idle', 'Conexão expirada. Entre de novo.'],
  [{ has_credentials: true, last_successful_sync: null }, 'idle', 'Conectado'],
  [CONNECTED, 'idle', 'Última sincronização há 3 h'],
  [CONNECTED, 'done', 'Última sincronização há 3 h'],
  [CONNECTED, 'syncing', 'Sincronizando seu relógio…'],
  [CONNECTED, 'failed', 'Não foi possível sincronizar o relógio.'],
] as const)('mostra a situação do relógio (GARM-12, 14) %#', async (data, phase, line) => {
  await card(data, phase);

  expect(screen.getByText(line)).toBeTruthy();
  expect(screen.getByRole('button', { name: `Relógio Garmin. ${line}` })).toBeTruthy();
});

it('sem internet não fala em falha de sincronização (GARM-17)', async () => {
  mockOnline = false;
  await card(CONNECTED, 'failed');

  expect(screen.queryByText('Não foi possível sincronizar o relógio.')).toBeNull();
});

it('abre a tela do relógio', async () => {
  await card(CONNECTED);

  await act(async () => void fireEvent.press(screen.getByRole('button')));

  expect(router.push).toHaveBeenCalledWith('/relogio');
});
