import { screen } from 'expo-router/testing-library';

import { messages } from '@/features/auth/messages';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { renderRoutes } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
});

describe('login route (AUTH-01)', () => {
  it('at /login the real route shows the form: fields, Entrar button and the forgot password link', async () => {
    await renderRoutes('/login');

    expect(screen).toHavePathname('/login');
    expect(screen.getByLabelText('E-mail')).toBeTruthy();
    expect(screen.getByLabelText('Senha')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy();
    expect(screen.getByRole('link', { name: messages.forgotLink })).toBeTruthy();
  });
});
