import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, StyleSheet, type AlertButton } from 'react-native';

import { GarminScreen } from '@/features/garmin/components/garmin-screen';
import { garminSyncStatus, resetGarminSync } from '@/features/garmin/sync';
import { dropPolar } from '@/features/profile/polar';
import { AppApiError } from '@/services/api/errors';
import { connectGarmin, disconnectGarmin, getGarminState, syncGarminActivities } from '@/services/endpoints/garmin';
import { queryClient } from '@/services/query/query-client';

import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockOnline = true;
let mockApiUrl = 'https://api.test/api';
const mockSession = { session: { user: { id: 7 } } };

jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline, isOnline: () => mockOnline }));
const mockWrites: unknown[] = [];
jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => ({ run: async (...args: unknown[]) => void mockWrites.push(args), first: async () => null, all: async () => [] }),
}));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => mockSession },
  useSession: (selector: (state: unknown) => unknown) => selector({ status: 'authenticated', ...mockSession }),
}));
jest.mock('@/config/env', () => ({
  env: {
    get apiUrl() {
      return mockApiUrl;
    },
  },
}));
const mockHeader = jest.fn();
jest.mock('@/components/navigation/stack-header', () => ({
  StackHeader: (props: object) => {
    mockHeader(props);
    return null;
  },
}));
let mockPolar: object | undefined;
jest.mock('@/features/profile/polar', () => ({ dropPolar: jest.fn(), usePolarState: () => ({ data: mockPolar }) }));
jest.mock('@/services/endpoints/garmin', () => ({
  getGarminState: jest.fn(),
  connectGarmin: jest.fn(),
  disconnectGarmin: jest.fn(),
  syncGarminActivities: jest.fn(),
}));

const state = jest.mocked(getGarminState);
const connect = jest.mocked(connectGarmin);
const disconnect = jest.mocked(disconnectGarmin);
const sync = jest.mocked(syncGarminActivities);
const dropOther = jest.mocked(dropPolar);

const CONNECTED = { has_credentials: true, is_token_valid: true, last_successful_sync: null };
const OFF = { has_credentials: false, is_token_valid: false };

beforeEach(() => {
  for (const mock of [state, connect, disconnect, sync]) mock.mockReset();
  queryClient.clear();
  resetGarminSync();
  mockPolar = undefined;
  mockHeader.mockClear();
  // No Polar connected: connecting the Garmin disconnects nothing (WATCH-08).
  dropOther.mockReset().mockResolvedValue('none');
  mockOnline = true;
  mockApiUrl = 'https://api.test/api';
});
afterEach(() => jest.restoreAllMocks());

const open = () =>
  render(
    <QueryClientProvider client={queryClient}>
      <GarminScreen />
    </QueryClientProvider>,
  );
const press = (name: string) => act(async () => void fireEvent.press(screen.getByRole('button', { name })));
const disabled = (name: string) => screen.getByRole('button', { name }).props.accessibilityState.disabled;

it.each([
  [OFF, 'Não conectado'],
  [{ has_credentials: true, is_token_valid: true, needs_reauthentication: true }, 'Conexão expirada. Entre de novo.'],
])('mostra o formulário quando o estado é "%#" (GARM-01, 02)', async (data, title) => {
  state.mockResolvedValue(data);
  await open();

  expect(await screen.findByText(title)).toBeTruthy();
  expect(screen.getByLabelText('Senha da Garmin')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Sincronizar agora' })).toBeNull();
});

it('mostra "Conectado" com a idade da última sincronização, sem formulário (GARM-01)', async () => {
  state.mockResolvedValue({ ...CONNECTED, last_successful_sync: new Date(Date.now() - 5 * 60_000).toISOString() });
  await open();

  expect(await screen.findByText('Conectado')).toBeTruthy();
  expect(screen.getByText('Última sincronização há 5 min')).toBeTruthy();
  expect(screen.queryByLabelText('Senha da Garmin')).toBeNull();
});

it('depois de conectar mostra "Relógio conectado." e sincroniza (GARM-05)', async () => {
  state.mockResolvedValueOnce(OFF).mockResolvedValue(CONNECTED);
  connect.mockResolvedValue('connected');
  sync.mockResolvedValue({ success: true, saved: 2, updated: 0 });
  await open();
  await screen.findByText('Não conectado');

  await fireEvent.changeText(screen.getByLabelText('E-mail da Garmin'), 'a@b.com');
  await fireEvent.changeText(screen.getByLabelText('Senha da Garmin'), 's');
  await press('Conectar');

  expect(await screen.findByText('Relógio conectado.')).toBeTruthy();
  expect(await screen.findByText('2 atividades novas.')).toBeTruthy();
  expect(sync).toHaveBeenCalledTimes(1);
});

it('"Sincronizar agora" avisa enquanto roda e depois o resultado (GARM-12, 13)', async () => {
  state.mockResolvedValue(CONNECTED);
  let release!: () => void;
  sync.mockImplementation(() => new Promise((resolve) => (release = () => resolve({ success: true, saved: 0, updated: 0 }))));
  await open();
  await screen.findByText('Conectado');

  await press('Sincronizar agora');
  expect(screen.getByText('Sincronizando seu relógio…')).toBeTruthy();
  expect(disabled('Desconectar relógio')).toBe(true);
  await act(async () => release());

  expect(await screen.findByText('Nenhuma atividade nova.')).toBeTruthy();
});

it.each([
  [new AppApiError('network'), 'Não foi possível sincronizar o relógio.'],
  [new AppApiError('http', { status: 404 }), 'Seu perfil de aluno ainda não foi criado. Fale com seu treinador.'],
])('explica a falha da sincronização sem alerta (GARM-14) %#', async (error, message) => {
  state.mockResolvedValue(CONNECTED);
  sync.mockRejectedValue(error);
  const alert = jest.spyOn(Alert, 'alert');
  await open();
  await screen.findByText('Conectado');

  await press('Sincronizar agora');

  expect(await screen.findByText(message)).toBeTruthy();
  expect(alert).not.toHaveBeenCalled();
});

async function askToDisconnect() {
  const buttons: AlertButton[] = [];
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, options) => void buttons.push(...(options ?? [])));
  await open();
  await screen.findByText('Conectado');
  await press('Desconectar relógio');
  return { alert, buttons };
}

it('só desconecta depois da confirmação (GARM-08)', async () => {
  state.mockResolvedValueOnce(CONNECTED).mockResolvedValue(OFF);
  disconnect.mockResolvedValue();
  const { alert, buttons } = await askToDisconnect();

  expect(alert).toHaveBeenCalledWith(
    'Desconectar o relógio?',
    'As atividades já sincronizadas continuam no histórico. Para voltar a sincronizar, entre de novo.',
    expect.any(Array),
    { cancelable: true },
  );
  expect(disconnect).not.toHaveBeenCalled();
  await act(async () => buttons.find((b) => b.text === 'Desconectar')!.onPress!());

  expect(disconnect).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('Não conectado')).toBeTruthy();
});

it('desconectar esquece o resultado da última sincronização', async () => {
  state.mockResolvedValueOnce(CONNECTED).mockResolvedValueOnce(CONNECTED).mockResolvedValue(OFF);
  sync.mockResolvedValue({ success: true, saved: 0, updated: 0 });
  disconnect.mockResolvedValue();
  const { buttons } = await askToDisconnect();
  await press('Sincronizar agora');
  await screen.findByText('Nenhuma atividade nova.');

  await act(async () => buttons.find((b) => b.text === 'Desconectar')!.onPress!());

  expect(garminSyncStatus().phase).toBe('idle');
});

it('não deixa e-mail, senha ou código em cache, armazenamento ou log (GARM-07)', async () => {
  const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => jest.spyOn(console, level).mockImplementation(() => undefined));
  state.mockResolvedValueOnce(OFF).mockResolvedValue(CONNECTED);
  connect.mockResolvedValueOnce('mfa').mockResolvedValue('connected');
  sync.mockResolvedValue({ success: true, saved: 1, updated: 0 });
  mockWrites.length = 0;
  await open();
  await screen.findByText('Não conectado');

  await fireEvent.changeText(screen.getByLabelText('E-mail da Garmin'), 'secreto@exemplo.com');
  await fireEvent.changeText(screen.getByLabelText('Senha da Garmin'), 'senha-secreta');
  await press('Conectar');
  await fireEvent.changeText(screen.getByLabelText('Código de verificação'), '987654');
  await press('Confirmar');
  await screen.findByText('1 atividade nova.');

  const kept = JSON.stringify([
    queryClient.getQueryCache().getAll().map((q) => [q.queryKey, q.state.data]),
    mockWrites,
    logs.map((log) => log.mock.calls),
  ]);
  expect(mockWrites.length).toBeGreaterThan(0);
  // A mutation would hold the password in its variables (AD-002).
  expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
  expect(kept).not.toMatch(/secreto@exemplo|senha-secreta|987654/);
});

it('avisa quando a desconexão falha e continua conectado', async () => {
  state.mockResolvedValue(CONNECTED);
  disconnect.mockRejectedValue(new AppApiError('network'));
  const { buttons } = await askToDisconnect();

  await act(async () => buttons.find((b) => b.text === 'Desconectar')!.onPress!());

  expect(screen.getByText('Não foi possível desconectar. Tente de novo.')).toBeTruthy();
  expect(screen.getByText('Conectado')).toBeTruthy();
});

it('relê o estado quando a resposta da conexão se perde', async () => {
  state.mockResolvedValueOnce(OFF).mockResolvedValue(CONNECTED);
  connect.mockRejectedValue(new AppApiError('network'));
  await open();
  await screen.findByText('Não conectado');

  await fireEvent.changeText(screen.getByLabelText('E-mail da Garmin'), 'a@b.com');
  await fireEvent.changeText(screen.getByLabelText('Senha da Garmin'), 's');
  await press('Conectar');

  expect(await screen.findByText('Conectado')).toBeTruthy();
});

it('sem internet bloqueia as ações (GARM-09, 17)', async () => {
  state.mockResolvedValue(CONNECTED);
  const view = await open();
  await screen.findByText('Conectado');

  mockOnline = false;
  await view.rerender(
    <QueryClientProvider client={queryClient}>
      <GarminScreen />
    </QueryClientProvider>,
  );

  expect(screen.getByText('Precisa de internet.')).toBeTruthy();
  expect(disabled('Sincronizar agora')).toBe(true);
  expect(disabled('Desconectar relógio')).toBe(true);
  expect(screen.queryByText('Não foi possível sincronizar o relógio.')).toBeNull();
});

it('não mostra o formulário de senha num endereço sem https fora do desenvolvimento (GARM-10)', async () => {
  const runtime = globalThis as unknown as { __DEV__: boolean };
  const dev = runtime.__DEV__;
  runtime.__DEV__ = false;
  mockApiUrl = 'http://api.test/api';
  state.mockResolvedValue(OFF);
  await open();

  expect(await screen.findByText('Para conectar, o app precisa de um endereço seguro.')).toBeTruthy();
  expect(screen.queryByLabelText('Senha da Garmin')).toBeNull();
  runtime.__DEV__ = dev;
});

it('oferece "Tentar de novo" quando o estado não carrega', async () => {
  state.mockRejectedValueOnce(new AppApiError('http', { status: 400 })).mockResolvedValue(OFF);
  await open();

  expect(await screen.findByText('Não foi possível verificar o relógio.')).toBeTruthy();
  await press('Tentar de novo');

  await waitFor(() => expect(screen.getByText('Não conectado')).toBeTruthy());
  expect(sync).not.toHaveBeenCalled();
});

describe('one watch at a time (WATCH-07, 08, 09, 10, 13)', () => {
  const ONLY_ONE = 'Só um relógio fica conectado. Ao conectar outro, o atual é desconectado. As atividades já sincronizadas continuam no histórico.';
  const connectNow = async () => {
    state.mockResolvedValueOnce(OFF).mockResolvedValue(CONNECTED);
    connect.mockResolvedValue('connected');
    sync.mockResolvedValue({ success: true, saved: 0, updated: 0 });
    await open();
    await screen.findByText('Não conectado');
    await fireEvent.changeText(screen.getByLabelText('E-mail da Garmin'), 'a@b.com');
    await fireEvent.changeText(screen.getByLabelText('Senha da Garmin'), 's');
    await press('Conectar');
  };

  it.each([
    ['a Polar that is connected', { is_authorized: true }, true],
    ['no Polar', { is_authorized: false }, false],
    ['a Polar not read yet', undefined, false],
  ])('with %s, the notice above the form is shown: %s', async (_name, polar, shown) => {
    mockPolar = polar;
    state.mockResolvedValue(OFF);
    await open();
    await screen.findByText('Não conectado');

    expect(screen.queryByText(ONLY_ONE) !== null).toBe(shown);
  });

  it('after the server confirmed the connection, asks to disconnect the Polar, once', async () => {
    await connectNow();

    expect(await screen.findByText('Relógio conectado.')).toBeTruthy();
    expect(dropOther).toHaveBeenCalledTimes(1);
    expect(dropOther).toHaveBeenCalledWith('7', queryClient);
    expect(screen.queryByText(/Não foi possível desconectar o Polar/)).toBeNull();
  });

  it('says the Polar stayed when it could not be disconnected, keeping the Garmin connected', async () => {
    dropOther.mockResolvedValue('failed');
    await connectNow();

    expect(await screen.findByText('Conectado. Não foi possível desconectar o Polar. Desconecte pela tela dele.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sincronizar agora' })).toBeTruthy();
  });

  it('keeps the Polar when the connection fails', async () => {
    state.mockResolvedValue(OFF);
    connect.mockRejectedValue(new AppApiError('http', { status: 401 }));
    await open();
    await screen.findByText('Não conectado');
    await fireEvent.changeText(screen.getByLabelText('E-mail da Garmin'), 'a@b.com');
    await fireEvent.changeText(screen.getByLabelText('Senha da Garmin'), 's');
    await press('Conectar');

    expect(dropOther).not.toHaveBeenCalled();
  });

  it('goes back to the Início when opened without a previous screen (WATCH-13)', async () => {
    state.mockResolvedValue(OFF);
    await open();
    await screen.findByText('Não conectado');

    expect(mockHeader).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Relógio Garmin', parent: '/' }));
  });
});

it('UXS-30: offers "Trocar de relógio" while the Garmin is the only connected watch', async () => {
  state.mockResolvedValue(CONNECTED);
  mockPolar = { is_authorized: false };
  await open();
  await screen.findByText('Conectado');

  const link = screen.getByRole('link', { name: 'Trocar de relógio' });
  expect(StyleSheet.flatten(link.props.style).minHeight).toBeGreaterThanOrEqual(44);
});

it('UXS-30: with the Polar connected too there is no change to offer', async () => {
  state.mockResolvedValue(CONNECTED);
  mockPolar = { is_authorized: true };
  await open();
  await screen.findByText('Conectado');

  expect(screen.queryByRole('link', { name: 'Trocar de relógio' })).toBeNull();
});
