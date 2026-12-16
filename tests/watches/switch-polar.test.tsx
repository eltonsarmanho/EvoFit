import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';

import { sessionManager } from '@/features/auth/session';
import { dropGarmin } from '@/features/garmin/sync';
import { connectPolar, dropPolar, polarKeys, resetPolarSync, usePolar, usePolarState } from '@/features/profile/polar';
import { AppApiError } from '@/services/api/errors';
import { completePolarConnection, disconnectPolar, getPolarState, startPolarConnection } from '@/services/endpoints/polar';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/endpoints/polar', () => ({
  getPolarState: jest.fn(),
  syncPolarActivities: jest.fn(),
  startPolarConnection: jest.fn(),
  completePolarConnection: jest.fn(),
  disconnectPolar: jest.fn(),
}));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('expo-linking', () => ({ createURL: () => 'evofit://polar' }));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => false }));
jest.mock('expo/internal/bundle-origin', () => ({ getBundleOrigin: () => 'http://192.168.0.10:8081' }));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));
jest.mock('@/services/local-store/response-cache-repo', () => ({
  getResponse: jest.fn(() => Promise.resolve(null)),
  putResponse: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/garmin/sync', () => ({ refreshCharts: jest.fn(() => Promise.resolve()), dropGarmin: jest.fn() }));
jest.mock('@/features/training/queries', () => ({ shouldRetry: () => false }));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true, isOnline: () => true }));

const read = jest.mocked(getPolarState);
const start = jest.mocked(startPolarConnection);
const complete = jest.mocked(completePolarConnection);
const remove = jest.mocked(disconnectPolar);
const browser = jest.mocked(WebBrowser.openAuthSessionAsync);
const dropOther = jest.mocked(dropGarmin);

const LOGIN = 'https://flow.polar.com/oauth2/authorization?client_id=x&state=s1';
let client: QueryClient;
let generation = 0;
let calls: string[];

function signIn() {
  generation += 1;
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation,
      session: { accessToken: 'a', refreshToken: 'r', user: { id: 7, name: 'Ana', email: 'a@b.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
}

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

beforeEach(() => {
  jest.resetAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  calls = [];
  resetPolarSync();
  signIn();
  start.mockResolvedValue(LOGIN);
  browser.mockResolvedValue({ type: 'success', url: 'evofit://polar?state=s1&code=CODE-1' });
  complete.mockImplementation(async () => void calls.push('polar connected'));
  remove.mockResolvedValue(undefined);
  dropOther.mockImplementation(async () => {
    calls.push('garmin dropped');
    return 'dropped';
  });
});
afterEach(() => client.clear());

async function connect() {
  // As on the Polar screen, the state is on screen while the student connects.
  const hook = await renderHook(
    () => {
      usePolarState();
      return usePolar();
    },
    { wrapper },
  );
  await act(async () => {
    await connectPolar('7', client);
  });
  return hook;
}

describe('connecting the Polar keeps only one watch (WATCH-08, 09, 10)', () => {
  it('disconnects the Garmin only after the server confirmed the Polar', async () => {
    read.mockResolvedValue({ is_authorized: true });

    const { result } = await connect();

    expect(calls).toEqual(['polar connected', 'garmin dropped']);
    expect(result.current.link).toBe('connected');
  });

  it('a Garmin that was not connected changes nothing for the student', async () => {
    read.mockResolvedValue({ is_authorized: true });
    dropOther.mockResolvedValue('none');

    expect((await connect()).result.current.link).toBe('connected');
  });

  it('keeps the Polar connected and says the Garmin stayed when it could not be disconnected', async () => {
    read.mockResolvedValue({ is_authorized: true });
    dropOther.mockResolvedValue('failed');

    const { result } = await connect();

    expect(result.current.link).toBe('otherStays');
    expect(client.getQueryData(polarKeys.state)).toMatchObject({ is_authorized: true });
    expect(dropOther).toHaveBeenCalledTimes(1);
  });

  it('does not touch the Garmin when the student cancels the Polar login', async () => {
    read.mockResolvedValue({ is_authorized: false });
    browser.mockResolvedValue({ type: 'cancel' as const } as never);

    const { result } = await connect();

    expect(result.current.link).toBe('canceled');
    expect(dropOther).not.toHaveBeenCalled();
  });

  it('does not touch the Garmin when the server refuses to complete the Polar connection', async () => {
    read.mockResolvedValue({ is_authorized: false });
    complete.mockRejectedValue(new AppApiError('http', { status: 403 }));

    const { result } = await connect();

    expect(result.current.link).toBe('consent');
    expect(dropOther).not.toHaveBeenCalled();
  });

  it('does not touch the Garmin when the server does not confirm the Polar after the call', async () => {
    read.mockResolvedValue({ is_authorized: false });

    const { result } = await connect();

    expect(result.current.link).toBe('unconfirmed');
    expect(dropOther).not.toHaveBeenCalled();
  });
});

describe('dropPolar (WATCH-08, 09)', () => {
  it('does nothing when the Polar is not connected', async () => {
    read.mockResolvedValue({ is_authorized: false });

    await expect(dropPolar('7', client)).resolves.toBe('none');
    expect(remove).not.toHaveBeenCalled();
  });

  it('disconnects a connected Polar and answers dropped once the server says it is gone', async () => {
    read.mockResolvedValueOnce({ is_authorized: true }).mockResolvedValue({ is_authorized: false });

    await expect(dropPolar('7', client)).resolves.toBe('dropped');
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('is failed, with no call to disconnect, when the state cannot be read', async () => {
    read.mockRejectedValue(new AppApiError('network'));

    await expect(dropPolar('7', client)).resolves.toBe('failed');
    expect(remove).not.toHaveBeenCalled();
  });

  it('is failed when the disconnection is refused and the Polar is still connected', async () => {
    read.mockResolvedValue({ is_authorized: true });
    remove.mockRejectedValue(new AppApiError('http', { status: 500 }));

    await expect(dropPolar('7', client)).resolves.toBe('failed');
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
