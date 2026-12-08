import { fireEvent, render, screen } from '@testing-library/react-native';

import { SettingsSection } from '@/features/settings/settings-section';
import { changeSettings, DEFAULT_SETTINGS, useSettings } from '@/features/settings/store';

jest.mock('@/features/settings/store', () => ({
  ...jest.requireActual('@/features/settings/store'),
  changeSettings: jest.fn(),
}));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));

const change = jest.mocked(changeSettings);

beforeEach(() => {
  change.mockReset();
  useSettings.setState({ values: DEFAULT_SETTINGS, saveError: null });
});

it('CONF-01: offers the three appearances with the current one marked', async () => {
  await render(<SettingsSection />);

  expect(screen.getByRole('header', { name: 'Configurações' })).toBeTruthy();
  const selected = (name: string) => screen.getByRole('tab', { name }).props.accessibilityState.selected;
  expect([selected('Automático'), selected('Claro'), selected('Escuro')]).toEqual([true, false, false]);
  await fireEvent.press(screen.getByRole('tab', { name: 'Escuro' }));
  expect(change).toHaveBeenCalledWith({ appearance: 'dark' });
});

it('CONF-05: shows the rest switch off with its explanation', async () => {
  await render(<SettingsSection />);

  const row = screen.getByRole('switch', { name: 'Tempo entre séries' });
  expect(row.props.accessibilityState).toMatchObject({ checked: false });
  expect(screen.getByText('Conta o descanso quando você marca uma série.')).toBeTruthy();
  await fireEvent.press(row);
  expect(change).toHaveBeenCalledWith({ rest_timer_enabled: true });
});

it('shows the save error', async () => {
  useSettings.setState({ saveError: 'Não foi possível guardar a escolha.' });

  await render(<SettingsSection />);

  expect(screen.getByText('Não foi possível guardar a escolha.')).toBeTruthy();
});

it('CONF-05: flipping the switch itself saves the choice', async () => {
  await render(<SettingsSection />);

  await fireEvent(screen.getByTestId('rest-timer-switch'), 'valueChange', true);

  expect(change).toHaveBeenCalledWith({ rest_timer_enabled: true });
});
