import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, Text } from 'react-native';

import * as rootLayout from '@/app/_layout';
import { ErrorScreen } from '@/components/errors/error-screen';

jest.mock('@/features/auth/session', () => ({ useSession: jest.fn() }));
jest.mock('@/features/auth/bootstrap', () => ({ startSession: jest.fn() }));

let broken = true;
function Screen() {
  if (broken) throw new Error('segredo-123');
  return <Text>tela normal</Text>;
}

afterEach(() => jest.restoreAllMocks());

it('the root layout exports the screen of unexpected failures (HARD-04)', () => {
  expect(rootLayout.ErrorBoundary).toBe(ErrorScreen);
});

it('a screen that fails says so, hides the error and works again on "Tentar de novo" (HARD-04)', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  broken = true;
  await renderRouter({ _layout: { default: jest.requireActual('expo-router').Slot, ErrorBoundary: ErrorScreen }, index: Screen });

  expect(await screen.findByRole('header', { name: 'Algo deu errado.' })).toBeTruthy();
  expect(screen.getByText('Seus registros continuam guardados no aparelho.')).toBeTruthy();
  expect(screen.queryByText(/segredo-123/)).toBeNull();
  expect(announce).toHaveBeenCalledWith(expect.stringContaining('Algo deu errado.'));

  broken = false;
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

  expect(await screen.findByText('tela normal')).toBeTruthy();
});
