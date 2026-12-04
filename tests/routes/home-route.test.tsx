import fs from 'fs';
import path from 'path';

import { screen } from 'expo-router/testing-library';

import { getHealth } from '@/services/endpoints/health';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR, renderRoutes, studentUser } from '../support/render-routes';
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

  it('at "/" the real route shows the home screen: greeting and Sair', async () => {
    await renderRoutes('/', { session: studentUser });

    expect(screen).toHavePathname('/');
    expect(screen.getByText('Olá, Maria!')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('no two route files resolve to the same URL', () => {
    const urls = routeFiles()
      .map(urlOf)
      .filter((url): url is string => url !== null);

    expect(urls.filter((url, index) => urls.indexOf(url) !== index)).toEqual([]);
    expect(urls.filter((url) => url === '/')).toHaveLength(1);
  });
});
