import fs from 'fs';
import path from 'path';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';

import { PasswordForm } from '@/features/profile/components/password-form';
import { AppApiError } from '@/services/api/errors';
import { setPassword } from '@/services/endpoints/profile';

let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/services/endpoints/profile', () => ({ setPassword: jest.fn() }));

const send = jest.mocked(setPassword);
const onChanged = jest.fn();
const FIELDS = ['Senha atual', 'Nova senha', 'Repita a nova senha'];

beforeEach(() => {
  send.mockReset();
  onChanged.mockReset();
  mockOnline = true;
});

const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const press = (name: string) => act(async () => void fireEvent.press(screen.getByRole('button', { name })));
const disabled = () => screen.getByRole('button', { name: 'Salvar nova senha' }).props.accessibilityState.disabled;
const values = () => FIELDS.map((label) => screen.getByLabelText(label).props.value);

async function filled(current = 'antiga123', next = 'nova12345', repeat = next) {
  await render(<PasswordForm onChanged={onChanged} onCancel={jest.fn()} onBusyChange={jest.fn()} />);
  await type('Senha atual', current);
  await type('Nova senha', next);
  await type('Repita a nova senha', repeat);
}

it('hides the three fields and shows them on request (PROF-08)', async () => {
  await filled();
  const secure = () => FIELDS.map((label) => screen.getByLabelText(label).props.secureTextEntry);

  expect(secure()).toEqual([true, true, true]);
  await press('Mostrar senhas');
  expect(secure()).toEqual([false, false, false]);
});

it('says why the new password cannot be sent (PROF-09)', async () => {
  await filled('antiga123', 'nova12345', 'nova12346');

  await press('Salvar nova senha');

  expect(screen.getByText('As senhas novas não são iguais.')).toBeTruthy();
  expect(send).not.toHaveBeenCalled();
});

it('sends once, then erases the fields and reports only after the answer (PROF-10)', async () => {
  let release!: () => void;
  send.mockReturnValue(new Promise<void>((resolve) => (release = resolve)));
  await filled();

  await press('Salvar nova senha');
  await press('Salvar nova senha');
  expect(onChanged).not.toHaveBeenCalled();
  await act(async () => release());

  expect(send.mock.calls).toEqual([['antiga123', 'nova12345']]);
  expect(onChanged).toHaveBeenCalledTimes(1);
  expect(values()).toEqual(['', '', '']);
});

it.each([
  [new AppApiError('http', { status: 401 }), 'Senha atual incorreta.'],
  [new AppApiError('http', { status: 500 }), 'Não foi possível alterar a senha. Tente de novo.'],
  [new AppApiError('network'), 'Não foi possível confirmar a troca. Se a senha atual for recusada, a nova já está valendo.'],
  [new AppApiError('http', { status: 502 }), 'Não foi possível confirmar a troca. Se a senha atual for recusada, a nova já está valendo.'],
  [new AppApiError('http', { status: 504 }), 'Não foi possível confirmar a troca. Se a senha atual for recusada, a nova já está valendo.'],
])('a refusal or a lost answer keeps what was typed (PROF-11)', async (failure, message) => {
  send.mockRejectedValue(failure);
  await filled();

  await press('Salvar nova senha');

  expect(screen.getByText(message)).toBeTruthy();
  expect(values()).toEqual(['antiga123', 'nova12345', 'nova12345']);
  expect(onChanged).not.toHaveBeenCalled();
});

it('cannot be sent without internet', async () => {
  mockOnline = false;
  await filled();

  expect(disabled()).toBe(true);
  expect(screen.getByText('Precisa de internet.')).toBeTruthy();
});

it('keeps the passwords out of queries, storage and logs (PROF-12)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/profile/components/password-form.tsx'), 'utf8');

  expect(source).not.toMatch(/useMutation\(|useQuery|response-cache|local-store|AsyncStorage|SecureStore|console\.|router\./);
});

it('hides the passwords when the app leaves the screen', async () => {
  const listeners: ((state: AppStateStatus) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.push(listener);
    return { remove: jest.fn() };
  });
  await filled();
  await press('Mostrar senhas');

  await act(async () => listeners.forEach((listener) => listener('background')));

  expect(screen.getByLabelText('Senha atual').props.secureTextEntry).toBe(true);
});

it('HARD-07: takes the screen reader to its title when it opens', async () => {
  const moved = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
  await filled();

  expect(screen.getByRole('header', { name: 'Trocar senha' })).toBeTruthy();
  expect(moved).toHaveBeenCalledWith(expect.anything(), 'focus');
});
