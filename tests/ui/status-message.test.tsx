import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const system = Platform.OS;
const on = (os: 'ios' | 'android') => Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });

beforeEach(() => announce.mockReset());
// The frames run only when the test says, so a slow machine cannot run one early.
let frames: FrameRequestCallback[] = [];
beforeEach(() => {
  frames = [];
  jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
});
const frame = () => act(async () => frames.splice(0).forEach((callback) => callback(0)));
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

  // Without this the View is flattened away on a device and nothing is announced.
  expect(region().props.collapsable).toBe(false);

  await view.rerender(<StatusMessage message="Não foi possível salvar." tone="danger" />);
  await frame();

  expect(region().props.style).toBeUndefined();
  expect(screen.getByText('Não foi possível salvar.')).toBeTruthy();
  expect(announce).not.toHaveBeenCalled();
});

it('on Android a message mounted together with its region arrives after it, so it counts as a change', async () => {
  on('android');
  await render(<StatusMessage message="Treino agendado." />);
  expect(screen.queryByText('Treino agendado.')).toBeNull();

  await frame();

  expect(screen.getByText('Treino agendado.')).toBeTruthy();
});
