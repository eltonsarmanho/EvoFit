import { dropGarmin, garminKeys, garminSyncStatus, syncGarmin } from '@/features/garmin/sync';
import { AppApiError } from '@/services/api/errors';
import { disconnectGarmin, getGarminState, syncGarminActivities } from '@/services/endpoints/garmin';
import { deleteResponse, getResponse, putResponse } from '@/services/local-store/response-cache-repo';
import { queryClient } from '@/services/query/query-client';

import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));
jest.mock('@/services/local-store/response-cache-repo', () => ({
  getResponse: jest.fn(),
  putResponse: jest.fn(),
  deleteResponse: jest.fn(),
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ session: { user: { id: 7 } } }) },
  useSession: jest.fn(),
}));
jest.mock('@/services/endpoints/garmin', () => ({
  ...jest.requireActual('@/services/endpoints/garmin'),
  getGarminState: jest.fn(),
  disconnectGarmin: jest.fn(),
  syncGarminActivities: jest.fn(),
}));

const read = jest.mocked(getGarminState);
const remove = jest.mocked(disconnectGarmin);
const sync = jest.mocked(syncGarminActivities);

beforeEach(() => {
  jest.resetAllMocks();
  queryClient.clear();
  remove.mockResolvedValue(undefined);
  jest.mocked(getResponse).mockResolvedValue(null);
  jest.mocked(putResponse).mockResolvedValue(undefined);
  jest.mocked(deleteResponse).mockResolvedValue(undefined);
});

describe('dropGarmin (WATCH-08, 09)', () => {
  it('does nothing when the server has no Garmin login', async () => {
    read.mockResolvedValue({ has_credentials: false });

    await expect(dropGarmin()).resolves.toBe('none');
    expect(remove).not.toHaveBeenCalled();
  });

  it('disconnects a connected Garmin, shows it gone at once and forgets its sync progress', async () => {
    sync.mockResolvedValue({ success: true, saved: 1, updated: 0 });
    await syncGarmin('7');
    expect(garminSyncStatus().phase).toBe('done');
    read.mockResolvedValue({ has_credentials: true, is_token_valid: true });

    await expect(dropGarmin()).resolves.toBe('dropped');

    expect(remove).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(garminKeys.state)).toMatchObject({ has_credentials: false });
    expect(garminSyncStatus()).toEqual({ phase: 'idle', newCount: 0 });
  });

  it('also disconnects a Garmin whose login expired', async () => {
    read.mockResolvedValue({ has_credentials: true, is_token_valid: false, needs_reauthentication: true });

    await expect(dropGarmin()).resolves.toBe('dropped');
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('is failed, with no call to disconnect, when the state cannot be read', async () => {
    read.mockRejectedValue(new AppApiError('network'));

    await expect(dropGarmin()).resolves.toBe('failed');
    expect(remove).not.toHaveBeenCalled();
  });

  it('is failed, once and without retrying, when the disconnection is refused, and leaves the state as the server has it', async () => {
    read.mockResolvedValue({ has_credentials: true, is_token_valid: true });
    remove.mockRejectedValue(new AppApiError('http', { status: 500 }));

    await expect(dropGarmin()).resolves.toBe('failed');
    expect(remove).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(garminKeys.state)).toMatchObject({ has_credentials: true });
  });
});
