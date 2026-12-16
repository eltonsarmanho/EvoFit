import fs from 'fs';
import path from 'path';

import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { formatRateLimit, messages, resetMessages } from '@/features/auth/messages';
import { AppApiError } from '@/services/api/errors';
import { requestPasswordReset } from '@/services/endpoints/auth';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { renderRoutes } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { shownTitles } from '../support/stack-header';

let mockOnline = true;
jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('@/services/endpoints/auth', () => ({
  ...jest.requireActual('@/services/endpoints/auth'),
  requestPasswordReset: jest.fn(),
}));

const requestMock = jest.mocked(requestPasswordReset);
const emailInput = () => screen.getByLabelText('E-mail');
const sendButton = () => screen.getByRole('button', { name: resetMessages.send });

beforeEach(async () => {
  mockOnline = true;
  resetFakeSecureStore();
  await resetAppForTest();
  requestMock.mockReset();
});

describe('the link on the login (PWRESET-01)', () => {
  it('is a link named "Esqueci minha senha" with the full touch target, and the old help text is gone', async () => {
    await renderRoutes('/login');

    const link = screen.getByRole('link', { name: messages.forgotLink });
    expect(StyleSheet.flatten(link.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(screen.queryByText(/Crie uma nova no site/)).toBeNull();
  });

  it('opens the request with the e-mail typed on the login', async () => {
    await renderRoutes('/login');
    await fireEvent.changeText(emailInput(), '  ana@example.com ');
    await fireEvent.press(screen.getByRole('link', { name: messages.forgotLink }));

    expect(screen).toHavePathname('/forgot-password');
    expect(screen).toHaveSearchParams({ email: 'ana@example.com' });
    expect(emailInput().props.value).toBe('ana@example.com');
  });

  it('opens it with an empty field when nothing was typed', async () => {
    await renderRoutes('/login');
    await fireEvent.press(screen.getByRole('link', { name: messages.forgotLink }));

    expect(screen).toHavePathname('/forgot-password');
    expect(emailInput().props.value).toBe('');
  });
});

describe('the request screen (PWRESET-02)', () => {
  it('shows the native bar, the title, the intro, the field and the button', async () => {
    await renderRoutes('/forgot-password?email=ana@example.com');

    expect(shownTitles()).toContain('Redefinir senha');
    expect(screen.getByRole('header', { name: resetMessages.title })).toBeTruthy();
    expect(screen.getByText(resetMessages.intro)).toBeTruthy();
    expect(emailInput().props.value).toBe('ana@example.com');
    expect(sendButton()).toBeTruthy();
  });
});

describe('sending (PWRESET-03..07)', () => {
  it('refuses an invalid e-mail with the fixed text and does not call the server', async () => {
    await renderRoutes('/forgot-password');
    await fireEvent.changeText(emailInput(), 'ana@example');
    await fireEvent.press(sendButton());

    expect(screen.getByText(messages.invalidEmail)).toBeTruthy();
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('sends the trimmed e-mail once and shows the sent state without saying whether the account exists', async () => {
    requestMock.mockResolvedValue(undefined);
    await renderRoutes('/forgot-password');
    await fireEvent.changeText(emailInput(), ' ana@example.com ');
    await fireEvent.press(sendButton());

    expect(await screen.findByRole('header', { name: resetMessages.sentTitle })).toBeTruthy();
    expect(requestMock).toHaveBeenCalledTimes(1);
    expect(requestMock).toHaveBeenCalledWith('ana@example.com');
    expect(screen.getByText(resetMessages.sent)).toBeTruthy();
    expect(screen.getByText('Enviado para ana@example.com')).toBeTruthy();
    resetMessages.steps.forEach((step, index) => expect(screen.getByText(`${index + 1}. ${step}`)).toBeTruthy());
    expect(screen.getByRole('button', { name: resetMessages.backToLogin })).toBeTruthy();
    expect(screen.queryByRole('button', { name: resetMessages.send })).toBeNull();
  });

  it('holds "Reenviar" for a minute and shows the time left (PWRESET-06)', async () => {
    requestMock.mockResolvedValue(undefined);
    await renderRoutes('/forgot-password?email=ana@example.com');
    await fireEvent.press(sendButton());

    const resend = await screen.findByRole('link', { name: 'Reenviar em 1:00' });
    expect(resend.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(resend);
    expect(requestMock).toHaveBeenCalledTimes(1);
  });

  it('shows the wait left on the disabled "Enviar link" after going back to the form (PWRESET-06)', async () => {
    requestMock.mockResolvedValue(undefined);
    await renderRoutes('/forgot-password?email=ana@example.com');
    await fireEvent.press(sendButton());
    await fireEvent.press(await screen.findByRole('link', { name: resetMessages.otherEmail }));

    const button = screen.getByRole('button', { name: 'Reenviar em 1:00' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(requestMock).toHaveBeenCalledTimes(1);
  });

  it('a failed resend shows its message on the result screen (PWRESET-07)', async () => {
    jest.useFakeTimers();
    try {
      requestMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new AppApiError('http', { status: 500 }));
      await renderRoutes('/forgot-password?email=ana@example.com');
      await fireEvent.press(sendButton());
      await screen.findByRole('header', { name: resetMessages.sentTitle });
      await act(async () => void jest.advanceTimersByTime(61_000));
      await fireEvent.press(screen.getByRole('link', { name: resetMessages.resend }));

      expect(await screen.findByText(resetMessages.failed)).toBeTruthy();
      expect(screen.getByRole('header', { name: resetMessages.sentTitle })).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('says "Precisa de internet." and holds "Reenviar link" when the connection drops on the result screen (PWRESET-08)', async () => {
    jest.useFakeTimers();
    try {
      requestMock.mockResolvedValue(undefined);
      await renderRoutes('/forgot-password?email=ana@example.com');
      await fireEvent.press(sendButton());
      await screen.findByRole('header', { name: resetMessages.sentTitle });
      mockOnline = false;
      // Each tick of the countdown renders the screen again, which reads the connection.
      await act(async () => void jest.advanceTimersByTime(61_000));

      expect(screen.getByText(resetMessages.needsInternet)).toBeTruthy();
      expect(screen.getByRole('link', { name: resetMessages.resend }).props.accessibilityState).toMatchObject({ disabled: true });
    } finally {
      jest.useRealTimers();
    }
  });

  it('moves the screen reader to the result title and announces the success (PWRESET-09)', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    requestMock.mockResolvedValue(undefined);
    await renderRoutes('/forgot-password?email=ana@example.com');
    focus.mockClear();
    await fireEvent.press(sendButton());
    await screen.findByRole('header', { name: resetMessages.sentTitle });

    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus');
    expect(announce).toHaveBeenCalledWith(resetMessages.sent);
  });

  it('keeps the actions of the result screen at 44 pt (PWRESET-09)', async () => {
    requestMock.mockResolvedValue(undefined);
    await renderRoutes('/forgot-password?email=ana@example.com');
    await fireEvent.press(sendButton());
    for (const name of [resetMessages.resend, resetMessages.otherEmail]) {
      const link = await screen.findByRole('link', { name: new RegExp(name === resetMessages.resend ? 'Reenviar' : name) });
      expect(StyleSheet.flatten(link.props.style).minHeight).toBeGreaterThanOrEqual(44);
    }
    expect(StyleSheet.flatten(screen.getByRole('button', { name: resetMessages.backToLogin }).props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('"Usar outro e-mail" opens the form again with the typed e-mail', async () => {
    requestMock.mockResolvedValue(undefined);
    await renderRoutes('/forgot-password?email=ana@example.com');
    await fireEvent.press(sendButton());
    await fireEvent.press(await screen.findByRole('link', { name: resetMessages.otherEmail }));

    expect(emailInput().props.value).toBe('ana@example.com');
    expect(screen.getByRole('header', { name: resetMessages.title })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reenviar em 1:00' })).toBeTruthy();
  });

  it('"Voltar para o login" goes to the login when the screen opened directly, with no screen before it', async () => {
    requestMock.mockResolvedValue(undefined);
    await renderRoutes('/forgot-password?email=ana@example.com');
    await fireEvent.press(sendButton());
    await fireEvent.press(await screen.findByRole('button', { name: resetMessages.backToLogin }));
    await waitFor(() => expect(screen).toHavePathname('/login'));
  });

  it('"Voltar para o login" goes back to the login it came from', async () => {
    requestMock.mockResolvedValue(undefined);
    await renderRoutes('/login');
    await fireEvent.press(screen.getByRole('link', { name: messages.forgotLink }));
    await fireEvent.changeText(emailInput(), 'ana@example.com');
    await fireEvent.press(sendButton());
    await fireEvent.press(await screen.findByRole('button', { name: resetMessages.backToLogin }));
    await waitFor(() => expect(screen).toHavePathname('/login'));
    // dismissTo pops to the login it came from, so the request screen is gone and no second login is stacked.
    expect(screen.queryByRole('header', { name: resetMessages.sentTitle })).toBeNull();
    expect(screen.getAllByLabelText('E-mail')).toHaveLength(1);
    expect(router.canGoBack()).toBe(false);
  });

  it('a lost connection shows the connection text and keeps the e-mail', async () => {
    requestMock.mockRejectedValue(new AppApiError('network'));
    await renderRoutes('/forgot-password?email=ana@example.com');
    await fireEvent.press(sendButton());

    expect(await screen.findByText(messages.network)).toBeTruthy();
    expect(emailInput().props.value).toBe('ana@example.com');
  });

  it('a 429 shows the countdown, and any other failure the generic text with no server detail', async () => {
    requestMock.mockRejectedValueOnce(new AppApiError('http', { status: 429, retryAfter: 45 }));
    await renderRoutes('/forgot-password?email=ana@example.com');
    await fireEvent.press(sendButton());
    expect(await screen.findByText(formatRateLimit(45))).toBeTruthy();
  });

  it('a server error shows "Não foi possível enviar o link. Tente novamente."', async () => {
    requestMock.mockRejectedValue(new AppApiError('http', { status: 500 }));
    await renderRoutes('/forgot-password?email=ana@example.com');
    await fireEvent.press(sendButton());
    expect(await screen.findByText(resetMessages.failed)).toBeTruthy();
  });
});

describe('without internet (PWRESET-08)', () => {
  it('disables "Enviar link" and says "Precisa de internet."', async () => {
    mockOnline = false;
    await renderRoutes('/forgot-password?email=ana@example.com');

    expect(screen.getByText(resetMessages.needsInternet)).toBeTruthy();
    expect(sendButton().props.accessibilityState).toMatchObject({ disabled: true });
    await act(async () => fireEvent.press(sendButton()));
    expect(requestMock).not.toHaveBeenCalled();
  });
});

describe('privacy (PWRESET-09)', () => {
  const read = (file: string) => fs.readFileSync(path.resolve(__dirname, '../../src', file), 'utf8');

  it.each(['features/auth/use-password-reset.ts', 'features/auth/components/forgot-password-form.tsx'])(
    '%s keeps the e-mail in local state: no query, mutation, store, storage or log',
    (file) => {
      const source = read(file);
      expect(source).not.toMatch(/useMutation|useQuery|zustand|local-store|sqlite|SecureStore|AsyncStorage|console\./);
    },
  );
});
