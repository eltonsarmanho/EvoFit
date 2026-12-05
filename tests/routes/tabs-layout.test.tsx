import fs from 'fs';
import path from 'path';

import { screen } from 'expo-router/testing-library';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR, renderRoutes, studentUser } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
});

describe('(tabs) layout (AUTH-18 support, AUTH-55)', () => {
  it('through the real tabs layout, "/" shows the Início tab and the home screen', async () => {
    await renderRoutes('/', { session: studentUser });

    expect(screen).toHavePathname('/');
    expect(screen.getByText('Início')).toBeTruthy();
    expect(screen.getByText('Olá, Maria!')).toBeTruthy();
  });

  it('hides the navigation header: the title "Início" appears only once, in the tab bar', async () => {
    await renderRoutes('/', { session: studentUser });

    expect(screen.getAllByText('Início')).toHaveLength(1);
  });

  it('takes the bar colors from the theme tokens: no literal color in the layout file', () => {
    const source = fs.readFileSync(path.join(APP_DIR, '(tabs)/_layout.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).not.toMatch(/rgba?\(/);
    expect(source).toContain('useTheme');
  });

  it('TRAIN-52: shows the "Início" and "Treinos" tabs, in that order', async () => {
    await renderRoutes('/', { session: studentUser });

    const labels = screen.getAllByText(/^(Início|Treinos)$/).map((node) => node.props.children);

    expect(labels).toEqual(['Início', 'Treinos']);
  });

  it('TRAIN-52: uses a Lucide icon and token colors for the Treinos tab', () => {
    const source = fs.readFileSync(path.join(APP_DIR, '(tabs)/_layout.tsx'), 'utf8');

    expect(source).toMatch(/from 'lucide-react-native'/);
    expect(source).toContain('name="treinos"');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
