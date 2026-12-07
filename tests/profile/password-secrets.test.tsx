import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import { PasswordForm } from '@/features/profile/components/password-form';
import { apiClient } from '@/services/api/client';
import { openLocalDb } from '@/services/local-store/expo-sqlite-db';
import { queryClient } from '@/services/query/query-client';

import { installFakeAdapter } from '../support/fake-adapter';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true }));
jest.mock('@/services/local-store/expo-sqlite-db', () => ({ openLocalDb: jest.fn() }));

const SECRETS = ['antiga-segredo', 'nova-segredo-1'];

it('a whole password change leaves the passwords in no log, cache or storage (PROF-12)', async () => {
  const fake = installFakeAdapter(apiClient);
  fake.on('PUT', '/auth/set-password', { data: { message: 'ok' } });
  const logs = (['log', 'info', 'warn', 'error', 'debug', 'trace'] as const).map((method) =>
    jest.spyOn(console, method).mockImplementation(() => undefined),
  );
  const storage = jest.spyOn(AsyncStorage, 'setItem');
  const secure = jest.spyOn(SecureStore, 'setItemAsync');
  const onChanged = jest.fn();
  await render(<PasswordForm onChanged={onChanged} onCancel={jest.fn()} onBusyChange={jest.fn()} />);
  await fireEvent.changeText(screen.getByLabelText('Senha atual'), SECRETS[0]);
  await fireEvent.changeText(screen.getByLabelText('Nova senha'), SECRETS[1]);
  await fireEvent.changeText(screen.getByLabelText('Repita a nova senha'), SECRETS[1]);

  await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Salvar nova senha' })));

  expect(onChanged).toHaveBeenCalled();
  const seen = JSON.stringify([
    ...logs.map((spy) => spy.mock.calls),
    storage.mock.calls,
    secure.mock.calls,
    queryClient.getQueryCache().getAll().map((query) => [query.queryKey, query.state.data]),
    queryClient.getMutationCache().getAll().map((mutation) => mutation.state),
  ]);
  for (const secret of SECRETS) expect(seen).not.toContain(secret);
  expect(openLocalDb).not.toHaveBeenCalled();
  fake.uninstall();
});
