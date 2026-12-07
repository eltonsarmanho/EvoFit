import fs from 'fs';
import path from 'path';

import { fireEvent, screen } from 'expo-router/testing-library';

import { getHealth } from '@/services/endpoints/health';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR, renderRoutes, studentUser } from '../support/render-routes';
import { shownTitles } from '../support/stack-header';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

/** Every file under src/app, relative to it. */
function routeFiles(dir = APP_DIR, base = ''): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = path.posix.join(base, entry.name);
    return entry.isDirectory() ? routeFiles(path.join(dir, entry.name), relative) : [relative];
  });
}

/** URL a route file answers to: groups "(x)" do not count, "index" is the folder itself. Layouts are not routes. */
function urlOf(file: string): string | null {
  const withoutExtension = file.replace(/\.(tsx?|jsx?)$/, '');
  const segments = withoutExtension.split('/').filter((segment) => !/^\(.*\)$/.test(segment));
  if (segments[segments.length - 1] === '_layout') return null;
  if (segments[segments.length - 1] === 'index') segments.pop();
  return `/${segments.join('/')}`;
}

jest.mock('@/services/endpoints/profile', () => ({
  ...jest.requireActual('@/services/endpoints/profile'),
  getProfile: jest.fn(() => new Promise(() => undefined)),
}));

jest.mock('@/services/endpoints/polar', () => ({ getPolarState: jest.fn(() => new Promise(() => undefined)) }));

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
});

describe('home route replaces the connectivity screen (AUTH-55, AUTH-39)', () => {
  it('removes src/app/index.tsx and keeps getHealth with its own test', () => {
    expect(fs.existsSync(path.join(APP_DIR, 'index.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(APP_DIR, '(tabs)/index.tsx'))).toBe(true);
    expect(typeof getHealth).toBe('function');
    expect(fs.existsSync(path.join(__dirname, '../health.test.ts'))).toBe(true);
  });

  it('at "/" the real route shows the home screen: the greeting, without Sair (PROF-07)', async () => {
    await renderRoutes('/', { session: studentUser });

    expect(screen).toHavePathname('/');
    expect(screen.getByText('Olá, Maria!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();
  });

  it('at "/perfil" the real route shows the Perfil tab with Sair, and no stack bar', async () => {
    await renderRoutes('/perfil', { session: studentUser });

    expect(screen).toHavePathname('/perfil');
    expect(screen.getByRole('header', { name: 'Perfil' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy();
    expect(shownTitles()).toEqual([]);
  });

  it('no two route files resolve to the same URL', () => {
    const urls = routeFiles()
      .map(urlOf)
      .filter((url): url is string => url !== null);

    expect(urls.filter((url, index) => urls.indexOf(url) !== index)).toEqual([]);
    expect(urls.filter((url) => url === '/')).toHaveLength(1);
  });
});

it('the Perfil lists the watches, the Garmin one opening its screen (PROF-13)', async () => {
  await renderRoutes('/perfil', { session: studentUser });

  expect(screen.getByRole('header', { name: 'Meus relógios' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Relógio Garmin/ }));
  expect(screen).toHavePathname('/relogio');
});
