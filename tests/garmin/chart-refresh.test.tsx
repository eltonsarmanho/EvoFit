import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { chartCacheKey, useIntensity, useLoadSeries, useWeeklyLoad } from '@/features/evolution/queries';
import { syncGarmin } from '@/features/garmin/sync';
import { getIntensity, getLoadSeries, getWeeklyLoad } from '@/services/endpoints/charts';
import { syncGarminActivities } from '@/services/endpoints/garmin';
import { migrate } from '@/services/local-store/migrations';
import { getResponse } from '@/services/local-store/response-cache-repo';
import { queryClient } from '@/services/query/query-client';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ session: { user: { id: 7 } } }) },
  useSession: jest.fn(),
}));
jest.mock('@/services/endpoints/charts', () => ({
  ...jest.requireActual('@/services/endpoints/charts'),
  getLoadSeries: jest.fn(),
  getIntensity: jest.fn(),
  getWeeklyLoad: jest.fn(),
}));
jest.mock('@/services/endpoints/garmin', () => ({ getGarminState: jest.fn(), syncGarminActivities: jest.fn() }));

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));

beforeEach(async () => {
  queryClient.clear();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
});

it.each([
  ['calories-over-time', useLoadSeries, getLoadSeries],
  ['intensity-distribution', useIntensity, getIntensity],
  ['training-load', useWeeklyLoad, getWeeklyLoad],
] as const)('uma leitura de %s iniciada antes da sincronização não é guardada (GARM-15)', async (chart, useChart, get) => {
  let answerOld!: (value: never) => void;
  jest
    .mocked(get as jest.Mock)
    .mockReset()
    .mockImplementationOnce(() => new Promise((resolve) => (answerOld = resolve)))
    .mockResolvedValue({ tag: 'depois' });
  jest.mocked(syncGarminActivities).mockResolvedValue({ success: true, saved: 1, updated: 0 });
  const view = await renderHook(() => useChart(30), { wrapper });
  await settle();

  await act(async () => syncGarmin('7'));
  await settle();
  await act(async () => answerOld({ tag: 'antes' } as never));
  await settle();

  await expect(getResponse(mockDb, '7', chartCacheKey(chart, 30))).resolves.toMatchObject({ body: { tag: 'depois' } });
  await view.unmount();
});
