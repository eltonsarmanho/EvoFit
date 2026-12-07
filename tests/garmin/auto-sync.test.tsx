import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { autoSyncGarmin, useGarminAutoSync } from '@/features/garmin/use-garmin-auto-sync';
import { readLastAttempt, syncGarmin } from '@/features/garmin/sync';
import { isOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import { getGarminState } from '@/services/endpoints/garmin';
import { queryClient } from '@/services/query/query-client';

import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockStatus = 'authenticated';
jest.mock('@/features/auth/session', () => ({
  useSession: (selector: (state: unknown) => unknown) => selector({ status: mockStatus, session: { user: { id: 7 } } }),
}));
jest.mock('@/features/garmin/sync', () => ({
  garminKeys: { state: ['garmin', 'state'] },
  readLastAttempt: jest.fn(),
  syncGarmin: jest.fn(),
}));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn() }));
jest.mock('@/services/endpoints/garmin', () => ({ getGarminState: jest.fn() }));

const sync = jest.mocked(syncGarmin);
const attempt = jest.mocked(readLastAttempt);
const state = jest.mocked(getGarminState);
const online = jest.mocked(isOnline);

const DUE = { has_credentials: true, last_successful_sync: null };

beforeEach(() => {
  jest.resetAllMocks();
  queryClient.clear();
  mockStatus = 'authenticated';
  online.mockReturnValue(true);
  attempt.mockResolvedValue(null);
  state.mockResolvedValue(DUE);
});

it('sincroniza quando já passou o intervalo (GARM-11)', async () => {
  await autoSyncGarmin('7');

  expect(sync).toHaveBeenCalledWith('7');
});

it('lê o estado de novo a cada vez, mesmo com um em cache', async () => {
  await autoSyncGarmin('7');
  await autoSyncGarmin('7');

  expect(state).toHaveBeenCalledTimes(2);
});

it.each([
  ['houve tentativa há pouco', () => attempt.mockResolvedValue(Date.now() - 60_000)],
  ['o servidor é antigo', () => state.mockResolvedValue({ has_credentials: true })],
  ['o estado não carrega', () => state.mockRejectedValue(new AppApiError('network'))],
])('não sincroniza quando %s', async (_name, arrange) => {
  arrange();

  await expect(autoSyncGarmin('7')).resolves.toBeUndefined();

  expect(sync).not.toHaveBeenCalled();
});

it('sem internet não consulta nem sincroniza (GARM-17)', async () => {
  online.mockReturnValue(false);

  await autoSyncGarmin('7');

  expect(state).not.toHaveBeenCalled();
  expect(sync).not.toHaveBeenCalled();
});

it('roda ao abrir e ao voltar ao app, e para ao sair', async () => {
  let change!: (next: AppStateStatus) => void;
  const remove = jest.fn();
  const listen = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    change = listener;
    return { remove } as never;
  });

  const hook = await renderHook(() => useGarminAutoSync());
  await act(async () => undefined);
  expect(state).toHaveBeenCalledTimes(1);

  await act(async () => change('background'));
  expect(state).toHaveBeenCalledTimes(1);
  await act(async () => change('active'));
  expect(state).toHaveBeenCalledTimes(2);

  await hook.unmount();
  expect(remove).toHaveBeenCalled();
  listen.mockRestore();
});

it('não faz nada sem sessão', async () => {
  mockStatus = 'anonymous';

  await renderHook(() => useGarminAutoSync());
  await act(async () => undefined);

  expect(state).not.toHaveBeenCalled();
});

it('a pedido sincroniza dentro do intervalo de uma hora (HOME-21)', async () => {
  attempt.mockResolvedValue(Date.now() - 60_000);

  await autoSyncGarmin('7', true);

  expect(sync).toHaveBeenCalledWith('7');
});

it.each([
  ['não conectado', { has_credentials: false }],
  ['com a conexão expirada', { has_credentials: true, is_token_valid: false }],
])('a pedido não sincroniza um relógio %s (HOME-21)', async (_name, answer) => {
  state.mockResolvedValue(answer);

  await autoSyncGarmin('7', true);

  expect(sync).not.toHaveBeenCalled();
});
