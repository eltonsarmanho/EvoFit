import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { PolarCard } from '@/features/profile/components/polar-card';
import { usePolar, usePolarState } from '@/features/profile/polar';
import type { PolarState } from '@/services/endpoints/polar';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual('react-native');
  return { Watch: () => null, ChevronRight: () => <View testID="arrow" /> };
});
let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/features/profile/polar', () => ({ usePolar: jest.fn(), usePolarState: jest.fn() }));

const card = async (data?: PolarState, phase = 'idle') => {
  jest.mocked(usePolarState).mockReturnValue({ data, dataUpdatedAt: Date.now() } as never);
  jest.mocked(usePolar).mockReturnValue({ phase } as never);
  await render(<PolarCard />);
};
const label = () => screen.getByRole('button').props.accessibilityLabel;

it.each([
  ['not connected', { is_authorized: false }, 'idle', 'Conecte para ver seus treinos aqui.'],
  ['connected without a sync', { is_authorized: true, last_successful_sync: null }, 'idle', 'Conectado'],
  ['a state not read yet', undefined, 'idle', 'Toque para ver a conexão.'],
  ['a sync running', { is_authorized: true }, 'syncing', 'Sincronizando seu relógio…'],
  ['a sync that failed', { is_authorized: true }, 'failed', 'Não foi possível sincronizar o Polar.'],
])('says it in one line when %s (POL-18)', async (_name, data, phase, line) => {
  await card(data, phase);

  expect(label()).toBe(`Relógio Polar. ${line}`);
});

it('shows when the last sync was (POL-18)', async () => {
  await card({ is_authorized: true, last_successful_sync: new Date(Date.now() - 2 * 3_600_000).toISOString() });

  expect(label()).toBe('Relógio Polar. Última sincronização há 2 h');
});

it('opens the Polar screen, with no button of its own (POL-18)', async () => {
  await card({ is_authorized: false });

  await act(async () => void fireEvent.press(screen.getByRole('button')));

  expect(router.push).toHaveBeenCalledWith('/relogio-polar');
  expect(screen.queryByText('Conectar Polar')).toBeNull();
});

it('has the arrow that says it opens another screen (POL-18)', async () => {
  await card({ is_authorized: false });

  expect(screen.getByTestId('arrow', { includeHiddenElements: true })).toBeTruthy();
});

it('does not mention a failed sync while offline', async () => {
  mockOnline = false;
  await card({ is_authorized: true }, 'failed');

  expect(label()).toBe('Relógio Polar. Conectado');
  mockOnline = true;
});
