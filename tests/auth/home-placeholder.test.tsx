import fs from 'fs';
import path from 'path';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton, type AlertOptions } from 'react-native';

import { HomePlaceholder } from '@/features/auth/components/home-placeholder';
import { sessionManager } from '@/features/auth/session';
import { apiClient } from '@/services/api/client';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { resetFakeSecureStore } from '../support/fake-secure-store';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

type Account = { id: number; name: string | null; email: string; admin: boolean; super_admin: boolean };
const student: Account = { id: 7, name: 'Maria da Silva', email: 'maria@example.com', admin: false, super_admin: false };
let fake: FakeAdapter;

function signedIn(user: Account = student) {
  sessionManager.store.setState(
    { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'refresh-1', user }, endReason: null },
    true,
  );
}

/** The confirmation dialog the screen asked for. */
function openConfirmation() {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  return {
    alert,
    read(): { title: string | null | undefined; buttons: AlertButton[]; options: AlertOptions } {
      const [title, , buttons, options] = alert.mock.calls[0];
      return { title, buttons: buttons ?? [], options: options ?? {} };
    },
  };
}

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  fake = installFakeAdapter(apiClient);
  fake.on('POST', '/auth/mobile/logout', { status: 204 });
});
afterEach(() => {
  jest.restoreAllMocks();
  fake.uninstall();
});

describe('content (AUTH-39)', () => {
  it('shows the first-name greeting on a single ellipsized line, and the Sair button', async () => {
    signedIn();

    await render(<HomePlaceholder />);

    const greeting = screen.getByText('Olá, Maria!');
    expect(greeting.props.numberOfLines).toBe(1);
    expect(greeting.props.ellipsizeMode).toBe('tail');
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('without a session shows "Olá!"', async () => {
    await render(<HomePlaceholder />);

    expect(screen.getByText('Olá!')).toBeTruthy();
  });

  it('a user with a null name gets "Olá!"', async () => {
    signedIn({ ...student, name: null });

    await render(<HomePlaceholder />);

    expect(screen.getByText('Olá!')).toBeTruthy();
  });
});

describe('logout confirmation (AUTH-33, AUTH-34, AUTH-35)', () => {
  it('tapping Sair asks "Sair da conta?" with Cancelar (cancel) and Sair (destructive), cancelable, and does not end the session yet', async () => {
    signedIn();
    const dialog = openConfirmation();
    await render(<HomePlaceholder />);

    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    expect(dialog.alert).toHaveBeenCalledTimes(1);
    const { title, buttons, options } = dialog.read();
    expect(title).toBe('Sair da conta?');
    expect(buttons.map(({ text, style }) => ({ text, style }))).toEqual([
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive' },
    ]);
    expect(options.cancelable).toBe(true);
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });

  it('confirming Sair ends the session with the user reason exactly once', async () => {
    signedIn();
    const end = jest.spyOn(sessionManager, 'end');
    const dialog = openConfirmation();
    await render(<HomePlaceholder />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    await act(async () => {
      dialog.read().buttons.find((button) => button.text === 'Sair')?.onPress?.();
    });

    expect(end).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledWith('user');
    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'user' });
  });

  it('Cancelar keeps the session and never calls end', async () => {
    signedIn();
    const end = jest.spyOn(sessionManager, 'end');
    const dialog = openConfirmation();
    await render(<HomePlaceholder />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    dialog.read().buttons.find((button) => button.text === 'Cancelar')?.onPress?.();

    expect(end).not.toHaveBeenCalled();
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });

  it('dismissing the dialog (Android back or tap outside) keeps the session and never calls end', async () => {
    signedIn();
    const end = jest.spyOn(sessionManager, 'end');
    const dialog = openConfirmation();
    await render(<HomePlaceholder />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    dialog.read().options.onDismiss?.();

    expect(end).not.toHaveBeenCalled();
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });
});

describe('theme', () => {
  it('has no literal color in the source file', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/auth/components/home-placeholder.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).not.toMatch(/rgba?\(/);
    expect(source).toContain('useTheme');
  });
});
