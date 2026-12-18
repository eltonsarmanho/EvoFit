import { garminKeys, garminSyncStatus } from '@/features/garmin/sync';
import { polarKeys, polarSyncStatus } from '@/features/profile/polar';
import { searchWatch } from '@/features/share/watch-search';
import { queryClient } from '@/services/query/query-client';

jest.mock('@/features/training/connectivity', () => ({ isOnline: () => true }));
jest.mock('@/features/garmin/sync', () => ({ garminKeys: { state: ['garmin', 'state'] }, garminSyncStatus: jest.fn() }));
jest.mock('@/features/garmin/use-garmin-auto-sync', () => ({ autoSyncGarmin: jest.fn() }));
jest.mock('@/features/profile/polar', () => ({
  polarKeys: { state: ['polar', 'state'] },
  autoSyncPolar: jest.fn(),
  polarSyncStatus: jest.fn(),
}));

const garmin = jest.mocked(garminSyncStatus);
const polar = jest.mocked(polarSyncStatus);
const read = async () => true;

beforeEach(() => {
  queryClient.clear();
  queryClient.setQueryData(garminKeys.state, { has_credentials: true });
  queryClient.setQueryData(polarKeys.state, { is_authorized: true });
  garmin.mockReturnValue({ phase: 'done', newCount: 0 });
  polar.mockReturnValue('done');
});
afterAll(() => queryClient.clear());

it('says the watches have nothing only after both answered', async () => {
  expect(await searchWatch('7', read)).toBe('none');
});

it.each(['failed', 'no_profile'] as const)('does not say it when the Garmin sync ends as %s', async (phase) => {
  garmin.mockReturnValue({ phase, newCount: 0 });

  expect(await searchWatch('7', read)).toBe('failed');
});

it('does not say it while a sync is still running', async () => {
  polar.mockReturnValue('syncing');

  expect(await searchWatch('7', read)).toBe('syncing');
});

it('does not say it when the Polar sync failed', async () => {
  polar.mockReturnValue('failed');

  expect(await searchWatch('7', read)).toBe('failed');
});

it('does not say it when the reading did not come from the server', async () => {
  expect(await searchWatch('7', async () => false)).toBe('failed');
});

it('ignores the sync of a watch that is not connected', async () => {
  queryClient.setQueryData(polarKeys.state, { is_authorized: false });
  polar.mockReturnValue('failed');

  expect(await searchWatch('7', read)).toBe('none');
});

it('does not say it when the state of a watch could not be read', async () => {
  await queryClient
    .fetchQuery({ queryKey: garminKeys.state, queryFn: () => Promise.reject(new Error('x')), retry: false, staleTime: 0 })
    .catch(() => undefined);

  expect(await searchWatch('7', read)).toBe('failed');
});
