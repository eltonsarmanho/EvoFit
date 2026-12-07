import { renderHook, waitFor } from '@testing-library/react-native';

import { sessionManager } from '@/features/auth/session';
import { autoSyncPolar, resetPolarSync } from '@/features/profile/polar';
import { usePolarAutoSync } from '@/features/profile/use-polar-auto-sync';
import { AppApiError } from '@/services/api/errors';
import { getPolarState, syncPolarActivities } from '@/services/endpoints/polar';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';
import { queryClient } from '@/services/query/query-client';

import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/endpoints/polar', () => ({ getPolarState: jest.fn(), syncPolarActivities: jest.fn() }));
jest.mock('@/features/garmin/sync', () => ({ refreshCharts: jest.fn() }));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));
jest.mock('@/services/local-store/response-cache-repo', () => ({ getResponse: jest.fn(), putResponse: jest.fn() }));
let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ isOnline: () => mockOnline }));

const read = jest.mocked(getPolarState);
const sync = jest.mocked(syncPolarActivities);
const attempt = jest.mocked(getResponse);
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

let generation = 0;

beforeEach(() => {
  queryClient.clear();
  resetPolarSync();
  mockOnline = true;
  read.mockReset().mockResolvedValue({ is_authorized: true, last_successful_sync: null });
  sync.mockReset().mockResolvedValue({ success: true, saved: 0, updated: 0 });
  attempt.mockReset().mockResolvedValue(null);
  jest.mocked(putResponse).mockReset().mockResolvedValue(undefined);
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: (generation += 1),
      session: { accessToken: 'a', refreshToken: 'r', user: { id: 7, name: 'Ana', email: 'a@b.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
});
afterEach(() => queryClient.clear());

it('syncs a connected watch whose last sync is over an hour old, and remembers the attempt (POL-16)', async () => {
  read.mockResolvedValue({ is_authorized: true, last_successful_sync: hoursAgo(2) });

  await autoSyncPolar('7');

  expect(sync).toHaveBeenCalledTimes(1);
  expect(putResponse).toHaveBeenCalledWith({}, '7', 'polar:last-attempt', null, expect.any(Number));
});

it.each([
  ['offline', () => (mockOnline = false)],
  ['not connected', () => read.mockResolvedValue({ is_authorized: false, last_successful_sync: null })],
  ['a server that does not tell the last sync', () => read.mockResolvedValue({ is_authorized: true })],
  ['a sync under an hour ago', () => read.mockResolvedValue({ is_authorized: true, last_successful_sync: hoursAgo(0.5) })],
  ['an attempt under an hour ago', () => attempt.mockResolvedValue({ fetchedAt: Date.now() - 60_000 } as never)],
  ['a state that cannot be read', () => read.mockRejectedValue(new AppApiError('network'))],
])('does nothing with %s (POL-16)', async (_name, arrange) => {
  arrange();

  await autoSyncPolar('7');

  expect(sync).not.toHaveBeenCalled();
});

it('when asked, syncs inside the hour, but never a watch that is not connected (HOME-21)', async () => {
  read.mockResolvedValue({ is_authorized: true, last_successful_sync: hoursAgo(0.1) });
  await autoSyncPolar('7', true);
  expect(sync).toHaveBeenCalledTimes(1);

  read.mockResolvedValue({ is_authorized: false });
  await autoSyncPolar('7', true);
  expect(sync).toHaveBeenCalledTimes(1);
});

it('runs when the app opens (POL-16)', async () => {
  await renderHook(() => usePolarAutoSync());

  await waitFor(() => expect(sync).toHaveBeenCalledTimes(1));
});
