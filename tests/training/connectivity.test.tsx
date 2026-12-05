import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { isOnline, isOnlineState, startConnectivity, useIsOnline } from '@/features/training/connectivity';

jest.mock('@react-native-community/netinfo', () =>
  jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

const netInfoAdd = NetInfo.addEventListener as unknown as jest.Mock;
const appStateAdd = AppState.addEventListener as unknown as jest.Mock;

type Reading = { isConnected: boolean | null; isInternetReachable: boolean | null | undefined };
const ONLINE: Reading = { isConnected: true, isInternetReachable: true };
const OFFLINE: Reading = { isConnected: false, isInternetReachable: false };

let unsubscribeNetInfo: jest.Mock;
let removeAppState: jest.Mock;

/** The handler `startConnectivity` registered with NetInfo (the mock never fires by itself). */
function emitNet(reading: Reading) {
  const call = netInfoAdd.mock.calls.at(-1);
  if (!call) throw new Error('startConnectivity did not subscribe to NetInfo');
  call[0](reading as NetInfoState);
}
function emitAppState(state: string) {
  const call = [...appStateAdd.mock.calls].reverse().find(([event]) => event === 'change');
  if (!call) throw new Error('startConnectivity did not subscribe to AppState');
  call[1](state);
}

let kick: jest.Mock;
let stop: () => void;

function begin() {
  stop = startConnectivity({ kick });
}

beforeEach(() => {
  unsubscribeNetInfo = jest.fn();
  removeAppState = jest.fn();
  netInfoAdd.mockReset().mockReturnValue(unsubscribeNetInfo);
  appStateAdd.mockReset().mockReturnValue({ remove: removeAppState });
  kick = jest.fn();
  (AppState as { currentState: string }).currentState = 'active';
});
afterEach(() => {
  stop?.();
  // Back to the default every test starts from.
  isOnlineStateReset();
});

function isOnlineStateReset() {
  begin();
  emitNet(ONLINE);
  stop();
  kick.mockClear();
}

describe('isOnlineState (TRAIN-35)', () => {
  it.each([
    [{ isConnected: true, isInternetReachable: true }, true],
    [{ isConnected: true, isInternetReachable: null }, true],
    [{ isConnected: true, isInternetReachable: undefined }, true],
    [{ isConnected: true, isInternetReachable: false }, false],
    [{ isConnected: false, isInternetReachable: true }, false],
    [{ isConnected: false, isInternetReachable: false }, false],
    [{ isConnected: false, isInternetReachable: null }, false],
    [{ isConnected: null, isInternetReachable: null }, false],
    [{ isConnected: null, isInternetReachable: true }, false],
  ] as [Reading, boolean][])('TRAIN-35: %j is online = %s', (reading, expected) => {
    expect(isOnlineState(reading)).toBe(expected);
  });
});

describe('connection state (TRAIN-35)', () => {
  it('TRAIN-35: follows NetInfo for both the hook and the plain getter', async () => {
    begin();
    const { result } = await renderHook(() => useIsOnline());
    expect(result.current).toBe(true);
    await act(async () => emitNet(OFFLINE));
    expect(result.current).toBe(false);
    expect(isOnline()).toBe(false);
    await act(async () => emitNet({ isConnected: true, isInternetReachable: null }));
    expect(result.current).toBe(true);
    expect(isOnline()).toBe(true);
    await act(async () => emitNet({ isConnected: true, isInternetReachable: false }));
    expect(result.current).toBe(false);
  });
});

describe('waking the outbox (TRAIN-28)', () => {
  it('TRAIN-28: kicks once when the connection returns, restarting the wait', () => {
    begin();
    emitNet(OFFLINE);
    expect(kick).not.toHaveBeenCalled();
    emitNet(ONLINE);
    expect(kick).toHaveBeenCalledTimes(1);
    expect(kick).toHaveBeenCalledWith({ resetWait: true });
  });

  it('TRAIN-28: does not kick for a change that stays online or stays offline', () => {
    begin();
    emitNet(ONLINE);
    emitNet({ isConnected: true, isInternetReachable: null });
    emitNet(ONLINE);
    expect(kick).not.toHaveBeenCalled();
    emitNet(OFFLINE);
    emitNet({ isConnected: false, isInternetReachable: null });
    emitNet(OFFLINE);
    expect(kick).not.toHaveBeenCalled();
  });

  it('TRAIN-28: a connection that is connected but without internet does not wake the outbox, reachable does', () => {
    begin();
    emitNet({ isConnected: true, isInternetReachable: false });
    emitNet({ isConnected: true, isInternetReachable: true });
    expect(kick).toHaveBeenCalledTimes(1);
  });

  it('TRAIN-28: kicks once each time the app returns to the foreground', () => {
    begin();
    emitAppState('background');
    emitAppState('inactive');
    expect(kick).not.toHaveBeenCalled();
    emitAppState('active');
    expect(kick).toHaveBeenCalledTimes(1);
    expect(kick).toHaveBeenLastCalledWith({ resetWait: true });
    emitAppState('active');
    expect(kick).toHaveBeenCalledTimes(1);
    emitAppState('background');
    emitAppState('active');
    expect(kick).toHaveBeenCalledTimes(2);
  });

  it('TRAIN-28: inactive to active (e.g. the notification shade) also counts as returning', () => {
    begin();
    emitAppState('inactive');
    emitAppState('active');
    expect(kick).toHaveBeenCalledTimes(1);
  });
});

describe('startConnectivity (TRAIN-35)', () => {
  it('TRAIN-35: returns a function that cancels both subscriptions', () => {
    begin();
    expect(netInfoAdd).toHaveBeenCalledTimes(1);
    expect(appStateAdd).toHaveBeenCalledWith('change', expect.any(Function));
    expect(unsubscribeNetInfo).not.toHaveBeenCalled();
    expect(removeAppState).not.toHaveBeenCalled();
    stop();
    expect(unsubscribeNetInfo).toHaveBeenCalledTimes(1);
    expect(removeAppState).toHaveBeenCalledTimes(1);
  });

  it('TRAIN-35: cancelling twice is harmless', () => {
    begin();
    stop();
    stop();
    expect(unsubscribeNetInfo).toHaveBeenCalledTimes(1);
    expect(removeAppState).toHaveBeenCalledTimes(1);
  });
});
