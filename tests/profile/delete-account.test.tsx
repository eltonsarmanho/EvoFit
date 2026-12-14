import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { DeleteAccountForm } from '@/features/profile/components/delete-account-form';
import { privacyUrl } from '@/features/profile/domain';
import { signOutDiscarding } from '@/features/training/sign-out';
import { AppApiError } from '@/services/api/errors';
import { deleteAccount } from '@/services/endpoints/auth';

let mockOnline = true;
jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/features/training/sign-out', () => ({ signOutDiscarding: jest.fn() }));
jest.mock('@/services/endpoints/auth', () => ({
  ...jest.requireActual('@/services/endpoints/auth'),
  deleteAccount: jest.fn(),
}));

const send = jest.mocked(deleteAccount);
const erase = jest.mocked(signOutDiscarding);
const alert = jest.spyOn(Alert, 'alert');
const user = { id: 7, name: 'Ana', email: 'ana@example.com', admin: false, super_admin: false };

beforeEach(() => {
  send.mockReset().mockResolvedValue(undefined);
  erase.mockReset().mockResolvedValue(undefined);
  alert.mockReset().mockImplementation(() => undefined);
  mockOnline = true;
  sessionManager.store.setState(
    { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'r', user }, endReason: null },
    true,
  );
});

async function submit(password = 'senha1234') {
  await render(<DeleteAccountForm onCancel={jest.fn()} onBusyChange={jest.fn()} />);
  await fireEvent.changeText(screen.getByLabelText('Sua senha'), password);
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Excluir minha conta' })));
}

const buttons = () => alert.mock.calls[0][2] as AlertButton[];
const confirm = () => act(async () => void buttons().find((b) => b.style === 'destructive')?.onPress?.());

it('says what is erased and that it is final (ACDEL-02)', async () => {
  await render(<DeleteAccountForm onCancel={jest.fn()} onBusyChange={jest.fn()} />);

  expect(screen.getByText(/treinos, cargas, medidas/)).toBeTruthy();
  expect(screen.getByText(/não pode ser desfeita/)).toBeTruthy();
});

it('sends nothing before the confirmation (ACDEL-03)', async () => {
  await submit();

  expect(alert).toHaveBeenCalledTimes(1);
  expect(send).not.toHaveBeenCalled();
});

it('erases the local data and ends the session once the server confirms (ACDEL-04)', async () => {
  await submit();
  await confirm();

  expect(send.mock.calls).toEqual([['senha1234']]);
  expect(erase.mock.calls).toEqual([['7']]);
  expect(alert.mock.calls[1][0]).toBe('Conta excluída');
});

it.each([
  [new AppApiError('http', { status: 403 }), 'Senha incorreta.'],
  [new AppApiError('http', { status: 429 }), 'Muitas tentativas. Espere um minuto e tente de novo.'],
  [new AppApiError('network'), 'Não foi possível confirmar a exclusão. Saia e tente entrar para conferir.'],
  [new AppApiError('http', { status: 500 }), 'Não foi possível excluir a conta. Tente de novo.'],
])('a refusal keeps the session and the data (ACDEL-05)', async (failure, message) => {
  send.mockRejectedValue(failure);

  await submit();
  await confirm();

  expect(screen.getByText(message)).toBeTruthy();
  expect(erase).not.toHaveBeenCalled();
});

it('blocks the submit offline (ACDEL-06)', async () => {
  mockOnline = false;

  await submit();

  expect(alert).not.toHaveBeenCalled();
});

it.each([
  ['https://host.example/dashboard/api/backend', 'https://host.example/dashboard/privacidade'],
  ['http://192.168.0.2:8000/api', 'http://192.168.0.2:8000/privacidade'],
])('opens the policy of the same server (ACDEL-07)', (api, page) => {
  expect(privacyUrl(api)).toBe(page);
});
