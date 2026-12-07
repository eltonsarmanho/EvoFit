import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ConnectForm } from '@/features/garmin/components/connect-form';
import { AppApiError } from '@/services/api/errors';
import { connectGarmin } from '@/services/endpoints/garmin';

let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/services/endpoints/garmin', () => ({ connectGarmin: jest.fn() }));

const connect = jest.mocked(connectGarmin);
const onConnected = jest.fn();
const NOTE = 'Sua senha é usada só para conectar. Ela não fica guardada no celular nem no servidor.';

beforeEach(() => {
  // Not resetAllMocks: it would also wipe the AppState subscription of the preset.
  connect.mockReset();
  onConnected.mockReset();
  mockOnline = true;
});

const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const press = (label: string) => act(async () => void fireEvent.press(screen.getByRole('button', { name: label })));
const disabled = (label: string) => screen.getByRole('button', { name: label }).props.accessibilityState.disabled;

async function filled() {
  await render(<ConnectForm onConnected={onConnected} />);
  await type('E-mail da Garmin', ' a@b.com ');
  await type('Senha da Garmin', 'segredo');
}

it('explica o uso da senha e a mantém oculta e sem correção (GARM-02)', async () => {
  await render(<ConnectForm onConnected={onConnected} />);

  expect(screen.getByText(NOTE)).toBeTruthy();
  const password = screen.getByLabelText('Senha da Garmin');
  expect(password.props.secureTextEntry).toBe(true);
  expect(password.props.autoCorrect).toBe(false);
  expect(disabled('Conectar')).toBe(true);
});

it('mostra e oculta a senha', async () => {
  await filled();

  await press('Mostrar senha');
  expect(screen.getByLabelText('Senha da Garmin').props.secureTextEntry).toBe(false);
  await press('Ocultar senha');
  expect(screen.getByLabelText('Senha da Garmin').props.secureTextEntry).toBe(true);
});

it('envia uma só vez, com o botão ocupado, e apaga a senha no sucesso (GARM-03, GARM-07)', async () => {
  let release!: (value: 'connected') => void;
  connect.mockReturnValue(new Promise((resolve) => (release = resolve)));
  await filled();

  await press('Conectar');
  expect(screen.getByRole('button', { name: 'Conectar' }).props.accessibilityState.busy).toBe(true);
  await act(async () => release('connected'));

  expect(connect).toHaveBeenCalledTimes(1);
  expect(connect).toHaveBeenCalledWith({ email: 'a@b.com', password: 'segredo', mfaCode: undefined });
  expect(onConnected).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Senha da Garmin').props.value).toBe('');
});

it('pede o código e reenvia com ele, avisando quando é recusado (GARM-04)', async () => {
  connect.mockResolvedValueOnce('mfa').mockResolvedValueOnce('mfa').mockResolvedValueOnce('connected');
  await filled();

  await press('Conectar');
  expect(screen.queryByText('Código não aceito. Confira o código e tente de novo.')).toBeNull();
  expect(disabled('Confirmar')).toBe(true);
  expect(screen.getByText('A Garmin enviou um código de verificação. Digite o código para concluir.')).toBeTruthy();

  await type('Código de verificação', '111111');
  await press('Confirmar');
  expect(screen.getByText('Código não aceito. Confira o código e tente de novo.')).toBeTruthy();
  expect(screen.getByLabelText('Código de verificação').props.value).toBe('');

  await type('Código de verificação', ' 222222 ');
  await press('Confirmar');
  expect(connect).toHaveBeenLastCalledWith({ email: 'a@b.com', password: 'segredo', mfaCode: '222222' });
  expect(onConnected).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Código de verificação').props.value).toBe('');
});

it('dois envios no mesmo instante fazem uma só chamada (GARM-03)', async () => {
  connect.mockReturnValue(new Promise(() => undefined));
  await filled();

  const { onSubmitEditing } = screen.getByLabelText('Senha da Garmin').props;
  await act(async () => {
    onSubmitEditing();
    onSubmitEditing();
  });

  expect(connect).toHaveBeenCalledTimes(1);
});

it('mantém o formulário e explica a falha (GARM-06)', async () => {
  connect.mockRejectedValue(new AppApiError('http', { status: 400 }));
  await filled();

  await press('Conectar');

  expect(screen.getByText('Não foi possível conectar. Confira o e-mail e a senha da Garmin.')).toBeTruthy();
  expect(screen.getByLabelText('Senha da Garmin').props.value).toBe('segredo');
  expect(onConnected).not.toHaveBeenCalled();
});

it('numa recusa depois do código pede para conferir também o código', async () => {
  connect.mockResolvedValueOnce('mfa').mockRejectedValueOnce(new AppApiError('http', { status: 400 }));
  await filled();
  await press('Conectar');

  await type('Código de verificação', '111111');
  await press('Confirmar');

  expect(screen.getByText('Não foi possível conectar. Confira o código, o e-mail e a senha da Garmin.')).toBeTruthy();
});

it('sem internet bloqueia o envio e diz por quê (GARM-09)', async () => {
  mockOnline = false;
  await filled();

  expect(disabled('Conectar')).toBe(true);
  expect(screen.getByText('Precisa de internet.')).toBeTruthy();
  await act(async () => void fireEvent(screen.getByLabelText('Senha da Garmin'), 'submitEditing'));
  expect(connect).not.toHaveBeenCalled();
});

it('conclui a conexão mesmo se o aluno sair da tela', async () => {
  let release!: (value: 'connected') => void;
  connect.mockReturnValue(new Promise((resolve) => (release = resolve)));
  await filled();
  await press('Conectar');

  await screen.unmount();
  await act(async () => release('connected'));

  expect(onConnected).toHaveBeenCalledTimes(1);
});

it('HARD-07: o pedido do código é anunciado ao leitor de tela', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announce.mockClear();
  connect.mockResolvedValueOnce('mfa');
  await filled();

  await press('Conectar');

  await waitFor(() => expect(announce).toHaveBeenCalledWith('A Garmin enviou um código de verificação. Digite o código para concluir.'));
});
