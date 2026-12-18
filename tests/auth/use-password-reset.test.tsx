import { act, renderHook } from '@testing-library/react-native';

import { formatRateLimit, messages, resetMessages } from '@/features/auth/messages';
import { RESEND_WAIT_MS, usePasswordReset } from '@/features/auth/use-password-reset';
import { AppApiError } from '@/services/api/errors';
import { requestPasswordReset } from '@/services/endpoints/auth';

jest.mock('@/services/endpoints/auth', () => ({ requestPasswordReset: jest.fn() }));

const requestMock = jest.mocked(requestPasswordReset);
const T0 = new Date('2026-12-16T12:00:00.000Z').getTime();

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

async function setup(initial = '') {
  const hook = await renderHook(() => usePasswordReset(initial));
  const send = async () => {
    await act(async () => {
      await hook.result.current.send();
    });
  };
  const type = async (email: string) => {
    await act(async () => hook.result.current.setEmail(email));
  };
  const advance = async (ms: number) => {
    await act(async () => {
      jest.advanceTimersByTime(ms);
    });
  };
  return { ...hook, send, type, advance };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  requestMock.mockReset();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('usePasswordReset (PWRESET-03..07)', () => {
  it('starts with the e-mail given by the login, or empty (PWRESET-02, edge case)', async () => {
    expect((await setup('ana@example.com')).result.current.email).toBe('ana@example.com');
    expect((await setup()).result.current.email).toBe('');
  });

  it.each(['', 'ana', 'ana@example', '  '])('"%s" is refused with the fixed text and never reaches the server (PWRESET-03)', async (value) => {
    const { result, type, send } = await setup();
    await type(value);
    await send();

    expect(result.current.emailError).toBe('Informe um e-mail válido.');
    expect(requestMock).not.toHaveBeenCalled();
    expect(result.current.sentTo).toBeNull();
  });

  it('typing again clears the e-mail error', async () => {
    const { result, type, send } = await setup('ana');
    await send();
    expect(result.current.emailError).not.toBeNull();
    await type('ana@example.com');
    expect(result.current.emailError).toBeNull();
  });

  it('sends the e-mail without the spaces at the ends, once while a request is on its way (PWRESET-04)', async () => {
    const pending = deferred<void>();
    requestMock.mockReturnValue(pending.promise);
    const { result, type, send } = await setup();
    await type('  ana@example.com ');

    let first!: Promise<void>;
    await act(async () => {
      first = result.current.send();
      void result.current.send();
    });
    expect(requestMock).toHaveBeenCalledTimes(1);
    expect(requestMock).toHaveBeenCalledWith('ana@example.com');
    expect(result.current.busy).toBe(true);

    await act(async () => {
      pending.resolve();
      await first;
    });
    expect(result.current.busy).toBe(false);
    await send();
    expect(requestMock).toHaveBeenCalledTimes(1); // the wait still holds
  });

  it('a 2xx moves to the sent state for that e-mail and starts the one minute wait (PWRESET-05, 06)', async () => {
    requestMock.mockResolvedValue(undefined);
    const { result, type, send, advance } = await setup();
    await type('ana@example.com');
    await send();

    expect(result.current.sentTo).toBe('ana@example.com');
    expect(result.current.message).toBeNull();
    expect(result.current.remaining).toBe(RESEND_WAIT_MS / 1000);

    await advance(30_000);
    expect(result.current.remaining).toBe(30);
    await send(); // still waiting: nothing is sent
    expect(requestMock).toHaveBeenCalledTimes(1);

    await advance(30_000);
    expect(result.current.remaining).toBe(0);
    await send();
    expect(requestMock).toHaveBeenCalledTimes(2);
    expect(result.current.remaining).toBe(60);
  });

  it('"Usar outro e-mail" goes back to the form and keeps what was typed', async () => {
    requestMock.mockResolvedValue(undefined);
    const { result, type, send } = await setup();
    await type('ana@example.com');
    await send();
    await act(async () => result.current.editEmail());

    expect(result.current.sentTo).toBeNull();
    expect(result.current.email).toBe('ana@example.com');
  });

  it('a network failure shows the connection text and keeps the e-mail, with no wait (PWRESET-07)', async () => {
    requestMock.mockRejectedValue(new AppApiError('network'));
    const { result, type, send } = await setup();
    await type('ana@example.com');
    await send();

    expect(result.current.message).toBe(messages.network);
    expect(result.current.email).toBe('ana@example.com');
    expect(result.current.sentTo).toBeNull();
    expect(result.current.remaining).toBe(0);
  });

  it('a 429 shows the countdown from Retry-After and holds new requests (PWRESET-07)', async () => {
    requestMock.mockRejectedValueOnce(new AppApiError('http', { status: 429, retryAfter: 90 }));
    const { result, type, send, advance } = await setup();
    await type('ana@example.com');
    await send();

    expect(result.current.message).toBe(formatRateLimit(90));
    await send();
    expect(requestMock).toHaveBeenCalledTimes(1);
    await advance(91_000);
    expect(result.current.message).toBeNull();
  });

  it.each([
    ['a 500', new AppApiError('http', { status: 500 })],
    ['a 422', new AppApiError('http', { status: 422 })],
    ['an invalid answer', new AppApiError('invalid_response')],
    ['an unexpected error', new Error('boom detail from somewhere')],
  ])('%s shows the generic text and never the server detail (PWRESET-07)', async (_name, error) => {
    requestMock.mockRejectedValue(error);
    const { result, type, send } = await setup();
    await type('ana@example.com');
    await send();

    expect(result.current.message).toBe(resetMessages.failed);
    expect(result.current.message).not.toContain('boom');
  });

  it('a later success clears the failure message', async () => {
    requestMock.mockRejectedValueOnce(new AppApiError('network')).mockResolvedValueOnce(undefined);
    const { result, type, send } = await setup();
    await type('ana@example.com');
    await send();
    expect(result.current.message).not.toBeNull();
    await send();

    expect(result.current.message).toBeNull();
    expect(result.current.sentTo).toBe('ana@example.com');
  });
});
