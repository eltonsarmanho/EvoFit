import fs from 'fs';
import path from 'path';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { AppState, KeyboardAvoidingView, TextInput } from 'react-native';

import { LoginForm } from '@/features/auth/components/login-form';
import { performLogin } from '@/features/auth/login-flow';
import { messages } from '@/features/auth/messages';
import { sessionManager } from '@/features/auth/session';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/features/auth/login-flow', () => ({ performLogin: jest.fn() }));

const performLoginMock = jest.mocked(performLogin);
const T0 = new Date('2026-12-04T12:00:00.000Z').getTime();
const addEventListener = AppState.addEventListener as unknown as jest.Mock;

function appStateHandler(): (state: string) => void {
  const call = [...addEventListener.mock.calls].reverse().find(([event]) => event === 'change');
  if (!call) throw new Error('the form did not subscribe to AppState changes');
  return call[1];
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

const emailInput = () => screen.getByLabelText('E-mail');
const passwordInput = () => screen.getByLabelText('Senha');

async function typeCredentials(email = 'ana@example.com', password = 'minha-senha') {
  await fireEvent.changeText(emailInput(), email);
  await fireEvent.changeText(passwordInput(), password);
}

type HostNode = ReturnType<typeof screen.getByText>;

/** Host ancestors of a node, nearest first (RNTL 14 only exposes host elements). */
function ancestors(node: HostNode): HostNode[] {
  const chain: HostNode[] = [];
  for (let current = node.parent; current; current = current.parent) chain.push(current);
  return chain;
}

/** Props of the nearest React component of the given type above a node: `behavior` never reaches the host. */
function propsOfAncestorComponent(node: HostNode, type: unknown): Record<string, unknown> | undefined {
  for (let fiber = node.unstable_fiber; fiber; fiber = fiber.return) {
    if (fiber.type === type) return fiber.memoizedProps as Record<string, unknown>;
  }
  return undefined;
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  resetFakeSecureStore();
  await resetAppForTest();
  sessionManager.store.setState({ status: 'anonymous', generation: 1, session: null, endReason: null }, true);
  performLoginMock.mockReset();
  addEventListener.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('lucide icons under jest (infrastructure of T23)', () => {
  it('Eye and EyeOff render under jest-expo through the moduleNameMapper, without any lucide mock', async () => {
    await render(
      <>
        <Eye testID="eye" />
        <EyeOff testID="eye-off" />
      </>,
    );

    expect(screen.getByTestId('eye', { hidden: true })).toBeTruthy();
    expect(screen.getByTestId('eye-off', { hidden: true })).toBeTruthy();
  });
});

describe('content (AUTH-01, AUTH-44)', () => {
  it('shows the logo, the E-mail and Senha fields, the Entrar button and the help text', async () => {
    await render(<LoginForm />);

    expect(JSON.stringify(screen.getByLabelText('EvoFit').props.source)).toContain('evofit-nexus-');
    expect(emailInput()).toBeTruthy();
    expect(passwordInput()).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy();
    expect(screen.getByText('Esqueceu a senha? Crie uma nova no site do EvoFit, em "Esqueceu a senha?".')).toBeTruthy();
    expect(messages.forgotPassword).toBe('Esqueceu a senha? Crie uma nova no site do EvoFit, em "Esqueceu a senha?".');
  });

  it('the help text is plain text: no touchable ancestor and no button or link with that name', async () => {
    await render(<LoginForm />);

    const help = screen.getByText(messages.forgotPassword);
    // the scroll container responds to scrolling; what matters is the text and its direct wrappers
    const wrappers = ancestors(help).filter((node) => node.type !== 'RCTScrollView');
    const touchable = wrappers.filter((node) => node.props.onClick || node.props.onStartShouldSetResponder);
    expect(touchable.map((node) => node.type)).toEqual([]);
    expect(screen.queryAllByRole('button', { name: messages.forgotPassword })).toHaveLength(0);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });
});

describe('field properties (AUTH-40)', () => {
  it('the e-mail field asks for the e-mail keyboard, no capitalization, no autocorrect and e-mail autofill', async () => {
    await render(<LoginForm />);

    expect(emailInput().props).toMatchObject({
      keyboardType: 'email-address',
      autoCapitalize: 'none',
      autoCorrect: false,
      autoComplete: 'email',
      textContentType: 'emailAddress',
    });
  });

  it('the password field is hidden, without autocorrect and with password autofill', async () => {
    await render(<LoginForm />);

    expect(passwordInput().props).toMatchObject({
      secureTextEntry: true,
      autoCorrect: false,
      autoComplete: 'current-password',
      textContentType: 'password',
    });
  });
});

describe('password visibility (AUTH-41, AUTH-57)', () => {
  it('the eye toggles secureTextEntry and the label between "Mostrar senha" and "Ocultar senha"', async () => {
    await render(<LoginForm />);
    expect(screen.queryByLabelText('Ocultar senha')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Mostrar senha'));
    expect(passwordInput().props.secureTextEntry).toBe(false);
    expect(screen.queryByLabelText('Mostrar senha')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Ocultar senha'));
    expect(passwordInput().props.secureTextEntry).toBe(true);
    expect(screen.getByLabelText('Mostrar senha')).toBeTruthy();
  });

  it.each(['background', 'inactive'])('going to %s hides the password again', async (state) => {
    await render(<LoginForm />);
    await fireEvent.press(screen.getByLabelText('Mostrar senha'));
    expect(passwordInput().props.secureTextEntry).toBe(false);

    await act(async () => {
      appStateHandler()(state);
    });

    expect(passwordInput().props.secureTextEntry).toBe(true);
    expect(screen.getByLabelText('Mostrar senha')).toBeTruthy();
  });

  it('coming back to active does not hide or reveal anything by itself', async () => {
    await render(<LoginForm />);
    await fireEvent.press(screen.getByLabelText('Mostrar senha'));

    await act(async () => {
      appStateHandler()('active');
    });

    expect(passwordInput().props.secureTextEntry).toBe(false);
  });
});

describe('keyboard actions (AUTH-42, AUTH-05, AUTH-59)', () => {
  it('"next" on the e-mail field moves the focus to the password field', async () => {
    const focus = jest.spyOn(TextInput.prototype, 'focus');
    await render(<LoginForm />);
    expect(emailInput().props.returnKeyType).toBe('next');

    await fireEvent(emailInput(), 'submitEditing');

    expect(focus).toHaveBeenCalledTimes(1);
    const focused = focus.mock.contexts[0] as { props: { accessibilityLabel: string } };
    expect(focused.props.accessibilityLabel).toBe('Senha');
    expect(performLoginMock).not.toHaveBeenCalled();
  });

  it('"send" on the password field submits the form like the button', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'network' });
    await render(<LoginForm />);
    await typeCredentials('  ana@example.com ', 'minha-senha');
    expect(passwordInput().props.returnKeyType).toBe('send');

    await fireEvent(passwordInput(), 'submitEditing');

    expect(performLoginMock).toHaveBeenCalledTimes(1);
    expect(performLoginMock).toHaveBeenCalledWith('ana@example.com', 'minha-senha');
  });

  it('the Entrar button submits the same way', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'network' });
    await render(<LoginForm />);
    await typeCredentials();

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    expect(performLoginMock).toHaveBeenCalledWith('ana@example.com', 'minha-senha');
  });

  it('the keyboard key sends no second login while one is in progress', async () => {
    const pending = deferred<Awaited<ReturnType<typeof performLogin>>>();
    performLoginMock.mockReturnValue(pending.promise);
    await render(<LoginForm />);
    await typeCredentials();

    await fireEvent(passwordInput(), 'submitEditing');
    await fireEvent(passwordInput(), 'submitEditing');

    expect(performLoginMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve({ ok: false, reason: 'network' });
    });
  });

  it('the keyboard key sends nothing during the rate-limit countdown, whatever the e-mail', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'rate_limited', retryAfter: 90 });
    await render(<LoginForm />);
    await typeCredentials();
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('Muitas tentativas. Tente novamente em 1:30.')).toBeTruthy();

    await fireEvent.changeText(emailInput(), 'outra@example.com');
    await fireEvent(passwordInput(), 'submitEditing');

    expect(performLoginMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Entrar' }).props.accessibilityState.disabled).toBe(true);
  });
});

describe('while logging in (AUTH-05)', () => {
  it('the button shows loading and is disabled, and both fields are read-only', async () => {
    const pending = deferred<Awaited<ReturnType<typeof performLogin>>>();
    performLoginMock.mockReturnValue(pending.promise);
    await render(<LoginForm />);
    await typeCredentials();
    expect(emailInput().props.editable).not.toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    expect(screen.getByTestId('button-loading')).toBeTruthy();
    expect(emailInput().props.editable).toBe(false);
    expect(passwordInput().props.editable).toBe(false);

    await act(async () => {
      pending.resolve({ ok: false, reason: 'network' });
    });
    expect(emailInput().props.editable).not.toBe(false);
    expect(screen.queryByTestId('button-loading')).toBeNull();
  });
});

describe('errors and notices (AUTH-03, AUTH-04, AUTH-07, AUTH-38, AUTH-45, AUTH-46)', () => {
  it('an empty form shows the two field errors and calls nothing', async () => {
    await render(<LoginForm />);

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByText('Informe um e-mail válido.')).toBeTruthy();
    expect(screen.getByText('Informe a senha.')).toBeTruthy();
    expect(performLoginMock).not.toHaveBeenCalled();
  });

  it('a failed login shows its fixed message under the fields', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'invalid_credentials' });
    await render(<LoginForm />);
    await typeCredentials();

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByText('E-mail ou senha incorretos.')).toBeTruthy();
    expect(emailInput().props.value).toBe('ana@example.com');
    expect(passwordInput().props.value).toBe('');
  });

  it.each([
    ['expired', 'Sua sessão expirou. Entre novamente.'],
    ['trainer', 'Esta conta é de treinador. Use a versão web do EvoFit.'],
  ] as const)('endReason %s shows its notice', async (endReason, text) => {
    sessionManager.store.setState({ status: 'anonymous', generation: 2, session: null, endReason }, true);

    await render(<LoginForm />);

    expect(screen.getByText(text)).toBeTruthy();
  });

  it.each([['user' as const], [null]])('endReason %s shows no notice', async (endReason) => {
    sessionManager.store.setState({ status: 'anonymous', generation: 2, session: null, endReason }, true);

    await render(<LoginForm />);

    expect(screen.queryByText(messages.sessionExpired)).toBeNull();
    expect(screen.queryByText(messages.trainer)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a valid submit removes the ended-session notice', async () => {
    sessionManager.store.setState({ status: 'anonymous', generation: 2, session: null, endReason: 'expired' }, true);
    performLoginMock.mockResolvedValue({ ok: false, reason: 'network' });
    await render(<LoginForm />);
    expect(screen.getByText(messages.sessionExpired)).toBeTruthy();

    await typeCredentials();
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.queryByText(messages.sessionExpired)).toBeNull();
    expect(screen.getByText(messages.network)).toBeTruthy();
  });
});

describe('keyboard avoidance (AUTH-56)', () => {
  it('the content sits in a KeyboardAvoidingView with padding behavior and a scroll view that keeps taps', async () => {
    await render(<LoginForm />);

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(propsOfAncestorComponent(button, KeyboardAvoidingView)?.behavior).toBe('padding');
    const chain = ancestors(button);
    const scroll = chain.find((node) => node.props.keyboardShouldPersistTaps !== undefined);
    expect(scroll?.props.keyboardShouldPersistTaps).toBe('handled');
  });
});

describe('theme', () => {
  it('has no literal color in the source file', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/auth/components/login-form.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).not.toMatch(/rgba?\(/);
    expect(source).toContain('useTheme');
  });
});
