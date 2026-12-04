import { act, renderHook } from '@testing-library/react-native';

import { performLogin } from '@/features/auth/login-flow';
import { formatRateLimit, messages } from '@/features/auth/messages';
import { sessionManager } from '@/features/auth/session';
import { useLogin } from '@/features/auth/use-login';
import { queryClient } from '@/services/query/query-client';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/features/auth/login-flow', () => ({ performLogin: jest.fn() }));

const performLoginMock = jest.mocked(performLogin);
const T0 = new Date('2026-12-04T12:00:00.000Z').getTime();
const PASSWORD = '  s3nh@ secreta  ';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function setup() {
  const hook = await renderHook(() => useLogin());
  const fill = async (email: string, password: string) => {
    await act(async () => {
      hook.result.current.setEmail(email);
      hook.result.current.setPassword(password);
    });
  };
  const submit = async () => {
    await act(async () => {
      await hook.result.current.submit();
    });
  };
  const advance = async (ms: number) => {
    await act(async () => {
      jest.advanceTimersByTime(ms);
    });
  };
  return { ...hook, fill, submit, advance };
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  resetFakeSecureStore();
  await resetAppForTest();
  performLoginMock.mockReset();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('validation before sending (AUTH-03, AUTH-04)', () => {
  it.each([
    ['empty', ''],
    ['only spaces', '   '],
    ['without @', 'ana.example.com'],
    ['without domain', 'ana@'],
  ])('an %s e-mail sets "Informe um e-mail válido." and never calls performLogin', async (_label, email) => {
    const { result, fill, submit } = await setup();
    await fill(email, PASSWORD);

    await submit();

    expect(result.current.emailError).toBe('Informe um e-mail válido.');
    expect(result.current.passwordError).toBeNull();
    expect(performLoginMock).not.toHaveBeenCalled();
  });

  it('an empty password sets "Informe a senha." and never calls performLogin', async () => {
    const { result, fill, submit } = await setup();
    await fill('ana@example.com', '');

    await submit();

    expect(result.current.passwordError).toBe('Informe a senha.');
    expect(result.current.emailError).toBeNull();
    expect(performLoginMock).not.toHaveBeenCalled();
  });

  it('shows both errors together when both fields fail', async () => {
    const { result, submit } = await setup();

    await submit();

    expect(result.current.emailError).toBe('Informe um e-mail válido.');
    expect(result.current.passwordError).toBe('Informe a senha.');
    expect(performLoginMock).not.toHaveBeenCalled();
  });

  it('editing one field removes only its own error', async () => {
    const { result, submit } = await setup();
    await submit();

    await act(async () => {
      result.current.setEmail('a');
    });
    expect(result.current.emailError).toBeNull();
    expect(result.current.passwordError).toBe('Informe a senha.');

    await submit(); // email 'a' is invalid again
    expect(result.current.emailError).toBe('Informe um e-mail válido.');
    await act(async () => {
      result.current.setPassword('x');
    });
    expect(result.current.passwordError).toBeNull();
    expect(result.current.emailError).toBe('Informe um e-mail válido.');
  });
});

describe('sending and the double-submit lock (AUTH-05)', () => {
  it('calls performLogin once with the trimmed e-mail and the password as typed, and is busy meanwhile', async () => {
    const pending = deferred<Awaited<ReturnType<typeof performLogin>>>();
    performLoginMock.mockReturnValue(pending.promise);
    const { result, fill } = await setup();
    await fill('  ana@example.com  ', PASSWORD);

    await act(async () => {
      void result.current.submit();
    });

    expect(performLoginMock).toHaveBeenCalledTimes(1);
    expect(performLoginMock).toHaveBeenCalledWith('ana@example.com', PASSWORD);
    expect(result.current.busy).toBe(true);
    expect(result.current.submitDisabled).toBe(true);

    await act(async () => {
      pending.resolve({ ok: true });
    });
    expect(result.current.busy).toBe(false);
  });

  it('a second submit in the same tick, before any re-render, starts no second request', async () => {
    const pending = deferred<Awaited<ReturnType<typeof performLogin>>>();
    performLoginMock.mockReturnValue(pending.promise);
    const { result, fill } = await setup();
    await fill('ana@example.com', PASSWORD);

    await act(async () => {
      const submit = result.current.submit; // the very same handler, no re-render in between
      void submit();
      void submit();
    });
    expect(performLoginMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      void result.current.submit(); // and a later one while still busy
    });
    expect(performLoginMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({ ok: true });
    });
  });
});

describe('success (AUTH-06)', () => {
  it('empties the password, ends busy and keeps the password out of the query cache and the session state', async () => {
    performLoginMock.mockResolvedValue({ ok: true });
    const { result, fill, submit } = await setup();
    await fill('ana@example.com', PASSWORD);

    await submit();

    expect(result.current.password).toBe('');
    expect(result.current.busy).toBe(false);
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(JSON.stringify(sessionManager.store.getState())).not.toContain('secreta');
  });
});

describe('failure outcomes (AUTH-07, AUTH-09, AUTH-10, AUTH-11, AUTH-13, AUTH-48)', () => {
  it('invalid_credentials: fixed message, e-mail kept, password cleared', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'invalid_credentials' });
    const { result, fill, submit } = await setup();
    await fill('ana@example.com', PASSWORD);

    await submit();

    expect(result.current.message).toBe('E-mail ou senha incorretos.');
    expect(result.current.email).toBe('ana@example.com');
    expect(result.current.password).toBe('');
  });

  it.each([
    ['unavailable', messages.unavailable],
    ['network', messages.network],
    ['generic', messages.generic],
  ] as const)('%s: its fixed message, e-mail and password both kept', async (reason, text) => {
    performLoginMock.mockResolvedValue({ ok: false, reason });
    const { result, fill, submit } = await setup();
    await fill('ana@example.com', PASSWORD);

    await submit();

    expect(result.current.message).toBe(text);
    expect(result.current.email).toBe('ana@example.com');
    expect(result.current.password).toBe(PASSWORD);
  });

  it('invalid_email (422): error on the e-mail field, password kept, no form message', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'invalid_email' });
    const { result, fill, submit } = await setup();
    await fill('ana@example.com', PASSWORD);

    await submit();

    expect(result.current.emailError).toBe('Informe um e-mail válido.');
    expect(result.current.message).toBeNull();
    expect(result.current.password).toBe(PASSWORD);
  });

  it('trainer: trainer message, e-mail kept, password emptied', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'trainer' });
    const { result, fill, submit } = await setup();
    await fill('prof@example.com', PASSWORD);

    await submit();

    expect(result.current.message).toBe('Esta conta é de treinador. Use a versão web do EvoFit.');
    expect(result.current.email).toBe('prof@example.com');
    expect(result.current.password).toBe('');
  });

  it.each(['invalid_credentials', 'invalid_email', 'unavailable', 'network', 'generic', 'trainer'] as const)(
    'releases the lock after %s: the next submit calls performLogin again',
    async (reason) => {
      performLoginMock.mockResolvedValue({ ok: false, reason });
      const { result, fill, submit } = await setup();
      await fill('ana@example.com', PASSWORD);

      await submit();
      expect(result.current.busy).toBe(false);
      await fill('ana@example.com', PASSWORD); // invalid_credentials and trainer emptied it
      await submit();

      expect(performLoginMock).toHaveBeenCalledTimes(2);
    },
  );
});

describe('rate limit countdown (AUTH-08, AUTH-59, AUTH-62)', () => {
  it('retryAfter 90 shows 1:30 and then 1:29 one second later', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'rate_limited', retryAfter: 90 });
    const { result, fill, submit, advance } = await setup();
    await fill('ana@example.com', PASSWORD);

    await submit();
    expect(result.current.message).toBe('Muitas tentativas. Tente novamente em 1:30.');

    await advance(1000);
    expect(result.current.message).toBe('Muitas tentativas. Tente novamente em 1:29.');
  });

  it('retryAfter 60 (the default the use case reports) shows 1:00', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'rate_limited', retryAfter: 60 });
    const { result, fill, submit } = await setup();
    await fill('ana@example.com', PASSWORD);

    await submit();

    expect(result.current.message).toBe(formatRateLimit(60));
    expect(result.current.message).toBe('Muitas tentativas. Tente novamente em 1:00.');
  });

  it('keeps submit disabled and ignored for any e-mail typed while the countdown runs', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'rate_limited', retryAfter: 90 });
    const { result, fill, submit } = await setup();
    await fill('ana@example.com', PASSWORD);
    await submit();
    expect(performLoginMock).toHaveBeenCalledTimes(1);

    await fill('outra.pessoa@example.com', 'outra-senha');
    expect(result.current.submitDisabled).toBe(true);
    await submit();

    expect(performLoginMock).toHaveBeenCalledTimes(1);
    expect(result.current.message).toBe('Muitas tentativas. Tente novamente em 1:30.');
  });

  it('at 0:00 the message goes away and sending is allowed again', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'rate_limited', retryAfter: 90 });
    const { result, fill, submit, advance } = await setup();
    await fill('ana@example.com', PASSWORD);
    await submit();

    await advance(89_000);
    expect(result.current.message).toBe('Muitas tentativas. Tente novamente em 0:01.');
    expect(result.current.submitDisabled).toBe(true);

    await advance(1000);
    expect(result.current.message).toBeNull();
    expect(result.current.submitDisabled).toBe(false);

    performLoginMock.mockResolvedValue({ ok: true });
    await submit();
    expect(performLoginMock).toHaveBeenCalledTimes(2);
  });
});

describe('ended-session notice (AUTH-46)', () => {
  it('a valid submit clears the end reason of the previous session', async () => {
    performLoginMock.mockResolvedValue({ ok: false, reason: 'network' }); // not a success: only the hook can clear it
    sessionManager.store.setState({ status: 'anonymous', generation: 3, session: null, endReason: 'expired' }, true);
    const { fill, submit } = await setup();
    await fill('ana@example.com', PASSWORD);

    await submit();

    expect(sessionManager.store.getState().endReason).toBeNull();
  });

  it('an invalid form keeps the notice', async () => {
    sessionManager.store.setState({ status: 'anonymous', generation: 3, session: null, endReason: 'expired' }, true);
    const { submit } = await setup();

    await submit();

    expect(sessionManager.store.getState().endReason).toBe('expired');
  });
});

describe('the lock is released in a finally', () => {
  it('a rejected performLogin ends busy, shows the generic message, keeps both fields and allows a new submit', async () => {
    performLoginMock.mockRejectedValueOnce(new Error('segredo'));
    const { result, fill, submit } = await setup();
    await fill('ana@example.com', PASSWORD);

    await submit();

    expect(result.current.busy).toBe(false);
    expect(result.current.message).toBe('Não foi possível entrar. Tente novamente.');
    expect(JSON.stringify(result.current)).not.toContain('segredo');
    expect(result.current.email).toBe('ana@example.com');
    expect(result.current.password).toBe(PASSWORD);

    performLoginMock.mockResolvedValueOnce({ ok: true });
    await submit();
    expect(performLoginMock).toHaveBeenCalledTimes(2);
  });
});
