import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const system = Platform.OS;
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });

beforeEach(() => announce.mockReset());
afterEach(() => on(system as 'ios'));

it('speaks each new message on iOS, once', async () => {
  on('ios');
  const view = await render(<StatusMessage message={null} />);
  expect(announce).not.toHaveBeenCalled();

  await view.rerender(<StatusMessage message="Dados salvos." tone="success" />);
  await view.rerender(<StatusMessage message="Dados salvos." tone="success" />);

  expect(announce.mock.calls).toEqual([['Dados salvos.']]);
  expect(screen.getByText('Dados salvos.').props.accessibilityRole).toBe('alert');
});

it('on Android keeps a polite live region mounted, and takes no space while empty', async () => {
  on('android');
  const view = await render(<StatusMessage message={null} />);
  const region = () => view.toJSON() as unknown as { props: Record<string, unknown> };
  expect(region().props.accessibilityLiveRegion).toBe('polite');
  expect(region().props.style).toEqual({ position: 'absolute' });

  await view.rerender(<StatusMessage message="Não foi possível salvar." tone="danger" />);

  expect(region().props.style).toBeUndefined();
  expect(screen.getByText('Não foi possível salvar.')).toBeTruthy();
  expect(announce).not.toHaveBeenCalled();
});
