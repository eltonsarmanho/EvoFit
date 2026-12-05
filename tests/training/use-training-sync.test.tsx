import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { isOnline } from '@/features/training/connectivity';
import { startOutboxSession } from '@/features/training/outbox';
import { prefetchToday } from '@/features/training/queries';
import { useTrainingSync } from '@/features/training/use-training-sync';

jest.mock('@/features/training/outbox', () => ({ startOutboxSession: jest.fn() }));
jest.mock('@/features/training/queries', () => ({ prefetchToday: jest.fn() }));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn() }));

const startMock = jest.mocked(startOutboxSession);
const prefetchMock = jest.mocked(prefetchToday);
const onlineMock = jest.mocked(isOnline);
const appStateAdd = AppState.addEventListener as unknown as jest.Mock;

let release: jest.Mock;
let removeListener: jest.Mock;

async function emitAppState(state: string) {
  const call = [...appStateAdd.mock.calls].reverse().find(([event]) => event === 'change');
  if (!call) throw new Error('no AppState listener registered');
  await act(async () => call[1](state));
}

function signIn(id = 7) {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id, name: 'Maria', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
}

beforeEach(() => {
  release = jest.fn();
  removeListener = jest.fn();
  startMock.mockReset().mockReturnValue(release);
  prefetchMock.mockReset().mockResolvedValue(undefined);
  onlineMock.mockReset().mockReturnValue(true);
  appStateAdd.mockReset().mockReturnValue({ remove: removeListener });
  (AppState as { currentState: string }).currentState = 'active';
  sessionManager.store.setState({ status: 'anonymous', generation: 1, session: null, endReason: null }, true);
});

describe('useTrainingSync (TRAIN-20, TRAIN-34, TRAIN-35)', () => {
  it('TRAIN-34: with an authenticated session it starts the outbox and prefetches today, once each', async () => {
    signIn(7);
    await renderHook(() => useTrainingSync());

    expect(startMock).toHaveBeenCalledTimes(1);
    expect(prefetchMock).toHaveBeenCalledTimes(1);
    expect(prefetchMock).toHaveBeenCalledWith('7');
  });

  it('TRAIN-20: without a session it starts nothing and prefetches nothing', async () => {
    await renderHook(() => useTrainingSync());

    expect(startMock).not.toHaveBeenCalled();
    expect(prefetchMock).not.toHaveBeenCalled();
  });

  it('TRAIN-20: prefetches again on each return to the foreground after a period in the background', async () => {
    signIn();
    await renderHook(() => useTrainingSync());
    prefetchMock.mockClear();

    await emitAppState('active'); // already active: not a return
    expect(prefetchMock).not.toHaveBeenCalled();

    await emitAppState('background');
    await emitAppState('active');
    expect(prefetchMock).toHaveBeenCalledTimes(1);

    await emitAppState('inactive');
    await emitAppState('active');
    expect(prefetchMock).toHaveBeenCalledTimes(2);
  });

  it('TRAIN-20: does not prefetch while offline (the prefetch is for when there is a connection)', async () => {
    onlineMock.mockReturnValue(false);
    signIn();
    await renderHook(() => useTrainingSync());
    await emitAppState('background');
    await emitAppState('active');

    expect(prefetchMock).not.toHaveBeenCalled();
  });

  it('TRAIN-34: unmounting releases the outbox session and removes the listener', async () => {
    signIn();
    const hook = await renderHook(() => useTrainingSync());
    await hook.unmount();

    expect(release).toHaveBeenCalledTimes(1);
    expect(removeListener).toHaveBeenCalledTimes(1);
  });

  it('TRAIN-34: a remount takes a new outbox session and releases the old one, never two at once', async () => {
    signIn();
    const first = await renderHook(() => useTrainingSync());
    await first.unmount();
    await renderHook(() => useTrainingSync());

    expect(startMock).toHaveBeenCalledTimes(2);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('TRAIN-20: re-rendering with the same user does not start again', async () => {
    signIn(7);
    const hook = await renderHook(() => useTrainingSync());
    await hook.rerender({});

    expect(startMock).toHaveBeenCalledTimes(1);
    expect(prefetchMock).toHaveBeenCalledTimes(1);
  });

  it('TRAIN-20: a failed prefetch (404 or anything) shows no error and does not throw', async () => {
    prefetchMock.mockRejectedValue(new Error('404'));
    signIn();
    const hook = await renderHook(() => useTrainingSync());
    await act(async () => {
      await Promise.resolve();
    });

    expect(hook.result.current).toBeUndefined(); // the hook returns nothing and nothing was thrown
    expect(release).not.toHaveBeenCalled(); // the session keeps running
  });

  it('TRAIN-34: signing out releases the outbox session; a user switch prefetches for the new user', async () => {
    signIn(7);
    await renderHook(() => useTrainingSync());
    await act(async () => sessionManager.store.setState({ status: 'anonymous', session: null }));
    expect(release).toHaveBeenCalledTimes(1);

    await act(async () => signIn(8));
    expect(prefetchMock).toHaveBeenLastCalledWith('8');
  });
});
