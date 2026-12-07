import { sessionManager } from '@/features/auth/session';
import { apiClient } from '@/services/api/client';
import { setPassword } from '@/services/endpoints/profile';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

let fake: FakeAdapter;
beforeEach(async () => {
  await resetAppForTest();
  fake = installFakeAdapter(apiClient);
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: {
        accessToken: 'a.b.c',
        refreshToken: 'refresh-1',
        user: { id: 7, name: 'Ana', email: 'a@b.com', admin: false, super_admin: false },
      },
      endReason: null,
    },
    true,
  );
});
afterEach(() => fake.uninstall());

it('a wrong current password is an ordinary refusal: no renewal, no sign out (PROF-11)', async () => {
  fake.on('PUT', '/auth/set-password', { status: 401, data: { detail: 'Senha atual incorreta' } });

  await expect(setPassword('errada123', 'nova12345')).rejects.toMatchObject({ kind: 'http', status: 401 });

  expect(fake.calls).toHaveLength(1);
  expect(fake.calls[0].headers.authorization).toBe('Bearer a.b.c');
  expect(sessionManager.store.getState().status).toBe('authenticated');
});
