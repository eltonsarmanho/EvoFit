import { fireEvent, render, screen } from '@testing-library/react-native';

import { SettingsSection } from '@/features/settings/settings-section';
import { readRestSound, saveRestSound } from '@/features/training/rest-sound';
import { changeSettings, DEFAULT_SETTINGS, useSettings } from '@/features/settings/store';

jest.mock('@/features/settings/store', () => ({
  ...jest.requireActual('@/features/settings/store'),
  changeSettings: jest.fn(),
}));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));

jest.mock('@/features/training/rest-sound', () => ({ readRestSound: jest.fn(), saveRestSound: jest.fn() }));
jest.mock('@/features/auth/session', () => ({
  useSession: (selector: (state: unknown) => unknown) => selector({ status: 'authenticated', session: { user: { id: 7 } } }),
}));

const change = jest.mocked(changeSettings);
const readSound = jest.mocked(readRestSound);
const saveSound = jest.mocked(saveRestSound);

beforeEach(() => {
  change.mockReset();
  readSound.mockReset().mockResolvedValue(true);
  saveSound.mockReset();
  useSettings.setState({ values: DEFAULT_SETTINGS, saveError: null });
});

it('CONF-01: offers the three appearances with the current one marked', async () => {
  await render(<SettingsSection />);

  expect(screen.getByRole('header', { name: 'Aparência' })).toBeTruthy();
  const selected = (name: string) => screen.getByRole('tab', { name }).props.accessibilityState.selected;
  expect([selected('Automático'), selected('Claro'), selected('Escuro')]).toEqual([true, false, false]);
  await fireEvent.press(screen.getByRole('tab', { name: 'Escuro' }));
  expect(change).toHaveBeenCalledWith({ appearance: 'dark' });
});

it('CONF-05: shows the rest switch off with its explanation', async () => {
  await render(<SettingsSection />);

  const row = screen.getByRole('switch', { name: 'Contar descanso' });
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

describe('WUI-10: the switch of the beep', () => {
  const row = () => screen.getByRole('switch', { name: 'Bip ao fim do descanso' });

  it('is on by default and saves the choice of this student', async () => {
    await render(<SettingsSection />);

    expect(row().props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(row());

    expect(saveSound).toHaveBeenCalledWith('7', false);
    expect(row().props.accessibilityState).toMatchObject({ checked: false });
  });

  it('shows the stored choice', async () => {
    readSound.mockResolvedValue(false);

    await render(<SettingsSection />);

    expect(readSound).toHaveBeenCalledWith('7');
    expect(row().props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent(screen.getByTestId('rest-sound-switch'), 'valueChange', true);
    expect(saveSound).toHaveBeenCalledWith('7', true);
  });
});
