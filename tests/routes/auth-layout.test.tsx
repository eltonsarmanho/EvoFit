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

describe('(auth) layout (AUTH-18 support)', () => {
  it('through the real (auth) stack, /login shows the form and no navigation header', async () => {
    await renderRoutes('/login');

    expect(screen).toHavePathname('/login');
    expect(screen.getByLabelText('E-mail')).toBeTruthy();
    expect(screen.getByRole('link', { name: messages.forgotLink })).toBeTruthy();

    // the native stack always mounts a header config for the screen; "no header" means it is hidden
    const headers = screen.container.queryAll((node) => node.type === 'RNSScreenStackHeaderConfig');
    expect(headers.length).toBeGreaterThan(0);
    expect(headers.map((header) => header.props.hidden)).toEqual(headers.map(() => true));
  });
});
