import fs from 'fs';
import path from 'path';

import { act } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';

import { sessionManager } from '@/features/auth/session';
import { getOutbox } from '@/features/training/outbox';
import { useOfflineAnnouncement } from '@/features/training/use-offline-announcement';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR, renderRoutes, studentUser } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;

jest.mock('@/features/training/use-offline-announcement', () => ({ useOfflineAnnouncement: jest.fn() }));
jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/local-store/expo-sqlite-db', () => ({ openLocalDb: () => Promise.resolve(mockDb) }));

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
});
afterEach(() => {
  jest.restoreAllMocks();
  getOutbox().stop();
  mockDb.close();
});

describe('(tabs) layout (AUTH-18 support, AUTH-55)', () => {
  it('through the real tabs layout, "/" shows the Início tab and the home screen', async () => {
    await renderRoutes('/', { session: studentUser });

    expect(screen).toHavePathname('/');
    expect(screen.getByText('Início')).toBeTruthy();
    expect(screen.getByText('Olá, Maria!')).toBeTruthy();
    expect(useOfflineAnnouncement).toHaveBeenCalled();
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
    expect(source).toContain('name="(treinos)"');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it('TRAIN-34: entering the authenticated area starts the outbox for the signed-in user', async () => {
    const start = jest.spyOn(getOutbox(), 'start');

    await renderRoutes('/', { session: studentUser });
    await act(async () => {
      for (let i = 0; i < 30; i += 1) await Promise.resolve();
    });

    expect(start).toHaveBeenCalledWith(String(studentUser.id));
  });

  it('TRAIN-34, TRAIN-37: signing out stops the outbox and keeps the local data', async () => {
    await enqueue(mockDb, String(studentUser.id), { schedule_id: 10, exercise_id: 1, payload: '{}', now: 1 });
    const stop = jest.spyOn(getOutbox(), 'stop');
    await renderRoutes('/', { session: studentUser });
    await act(async () => {
      for (let i = 0; i < 30; i += 1) await Promise.resolve();
    });
    stop.mockClear();

    await act(async () => {
      sessionManager.end('user');
    });

    expect(stop).toHaveBeenCalled();
    const rows = await mockDb.first<{ total: number }>('SELECT COUNT(*) AS total FROM outbox');
    expect(rows?.total).toBe(1);
  });
});
