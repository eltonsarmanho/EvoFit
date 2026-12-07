import { chartCacheKey } from '@/features/evolution/queries';
import { ATTEMPT_KEY, garminKeys, garminSyncStatus, readLastAttempt, resetGarminSync, syncGarmin } from '@/features/garmin/sync';
import { AppApiError } from '@/services/api/errors';
import { getGarminState, syncGarminActivities } from '@/services/endpoints/garmin';
import { migrate } from '@/services/local-store/migrations';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';
import { queryClient } from '@/services/query/query-client';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;
let mockUserId: number | null = 7;

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => (mockUserId === null ? null : { session: { user: { id: mockUserId } } }) },
  useSession: jest.fn(),
}));
jest.mock('@/services/endpoints/garmin', () => ({
  ...jest.requireActual('@/services/endpoints/garmin'),
  getGarminState: jest.fn(),
  syncGarminActivities: jest.fn(),
}));

const sync = jest.mocked(syncGarminActivities);
const state = jest.mocked(getGarminState);
const CHART = chartCacheKey('training-load', 30);
const ok = (saved: number, updated = 0) => ({ success: true, saved, updated });
const notFound = new AppApiError('http', { status: 404 });

beforeEach(async () => {
  jest.resetAllMocks();
  mockUserId = 7;
  queryClient.clear();
  resetGarminSync();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  await putResponse(mockDb, '7', CHART, { old: true }, 1);
});

const chartCopy = () => getResponse(mockDb, '7', CHART);

it('registra a tentativa e informa quantas atividades chegaram (GARM-13)', async () => {
  sync.mockResolvedValue(ok(2));

  await syncGarmin('7');

  expect(garminSyncStatus()).toEqual({ phase: 'done', newCount: 2 });
  await expect(readLastAttempt('7')).resolves.toBeGreaterThan(0);
  await expect(getResponse(mockDb, '7', ATTEMPT_KEY)).resolves.toMatchObject({ body: null });
});

it('não inicia outra enquanto uma está em andamento (GARM-12)', async () => {
  let release!: (value: ReturnType<typeof ok>) => void;
  sync.mockReturnValue(new Promise((resolve) => (release = resolve)));

  const first = syncGarmin('7');
  const second = syncGarmin('7');
  await second;
  expect(garminSyncStatus().phase).toBe('syncing');
  release(ok(0));
  await first;

  expect(sync).toHaveBeenCalledTimes(1);
  expect(garminSyncStatus()).toEqual({ phase: 'done', newCount: 0 });
});

it.each([
  ['há atividades novas', ok(1), true],
  ['atividades mudaram', ok(0, 1), true],
  ['nada mudou', ok(0), false],
])('descarta as cópias dos gráficos quando %s (GARM-15)', async (_name, result, dropped) => {
  sync.mockResolvedValue(result);
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

  await syncGarmin('7');

  expect((await chartCopy()) === null).toBe(dropped);
  expect(invalidate.mock.calls.some(([filter]) => filter?.queryKey?.[0] === 'charts')).toBe(dropped);
  invalidate.mockRestore();
});

it.each([
  ['o servidor responde success: false', () => sync.mockResolvedValue({ success: false, saved: 0, updated: 0 })],
  ['a chamada falha', () => sync.mockRejectedValue(new AppApiError('network'))],
])('marca falha quando %s (GARM-14)', async (_name, arrange) => {
  state.mockResolvedValue({ has_credentials: true });
  arrange();

  await syncGarmin('7');

  expect(garminSyncStatus()).toEqual({ phase: 'failed', newCount: 0 });
  await expect(chartCopy()).resolves.not.toBeNull();
});

it.each([
  ['sem perfil de aluno', { has_credentials: true }, 'no_profile'],
  ['relógio removido em outro lugar', { has_credentials: false }, 'idle'],
])('num 404 lê o estado: %s', async (_name, fresh, phase) => {
  sync.mockRejectedValue(notFound);
  state.mockResolvedValue(fresh);

  await syncGarmin('7');

  expect(garminSyncStatus().phase).toBe(phase);
  expect(queryClient.getQueryData(garminKeys.state)).toEqual(fresh);
});

it('num 404 sem estado legível marca falha', async () => {
  sync.mockRejectedValue(notFound);
  state.mockRejectedValue(new AppApiError('network'));

  await syncGarmin('7');

  expect(garminSyncStatus().phase).toBe('failed');
});

it('registra a tentativa antes da resposta, mesmo que a chamada falhe (GARM-11)', async () => {
  let duringCall: number | null = null;
  sync.mockImplementation(async () => {
    duringCall = await readLastAttempt('7');
    throw new AppApiError('network');
  });

  await syncGarmin('7');

  expect(duringCall).not.toBeNull();
  await expect(readLastAttempt('7')).resolves.toBe(duringCall);
});

it('um success: false de um relógio removido em outro lugar não fica como falha', async () => {
  sync.mockResolvedValue({ success: false, saved: 0, updated: 0 });
  state.mockResolvedValue({ has_credentials: false });

  await syncGarmin('7');

  expect(garminSyncStatus().phase).toBe('idle');
  expect(queryClient.getQueryData(garminKeys.state)).toEqual({ has_credentials: false });
});

it('continua uma por vez mesmo depois de esquecer o resultado (GARM-12)', async () => {
  let release!: (value: ReturnType<typeof ok>) => void;
  sync.mockImplementation(() => new Promise((resolve) => (release = resolve)));
  const first = syncGarmin('7');
  await new Promise(setImmediate);

  resetGarminSync();
  await syncGarmin('7');
  expect(sync).toHaveBeenCalledTimes(1);
  release(ok(0));
  await first;

  sync.mockResolvedValue(ok(0));
  await syncGarmin('7');
  expect(sync).toHaveBeenCalledTimes(2);
});

it('ignora o resultado quando outro aluno entrou (GARM-16)', async () => {
  sync.mockImplementation(async () => {
    mockUserId = 9;
    return ok(3);
  });

  await syncGarmin('7');

  expect(garminSyncStatus()).toEqual({ phase: 'idle', newCount: 0 });
  await expect(chartCopy()).resolves.not.toBeNull();
});

it('não chama o servidor para um aluno que não é o da sessão', async () => {
  await syncGarmin('9');

  expect(sync).not.toHaveBeenCalled();
});

it('esquece o resultado que chega depois de desconectar', async () => {
  let release!: (value: ReturnType<typeof ok>) => void;
  let called!: () => void;
  const started = new Promise<void>((resolve) => (called = resolve));
  sync.mockImplementation(() => {
    called();
    return new Promise((resolve) => (release = resolve));
  });
  const running = syncGarmin('7');
  await started;

  resetGarminSync();
  release(ok(1));
  await running;

  expect(garminSyncStatus()).toEqual({ phase: 'idle', newCount: 0 });
});
