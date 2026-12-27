import fs from 'fs';
import path from 'path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { getOutbox } from '@/features/training/outbox';
import { migrate } from '@/services/local-store/migrations';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR, NeutralRoot, renderRoutes, studentUser } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;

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

// The calendar screen has its own tests (diario-index.test.tsx); here it is only the target of the tab.
function CalendarStub() {
  return <Text>Calendário do mês</Text>;
}

describe('UXS-25, DIARY-01: one tab for the calendar and "Meus treinos"', () => {
  const signIn = () =>
    sessionManager.store.setState(
      { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'refresh-1', user: studentUser }, endReason: null },
      true,
    );
  const open = async () => {
    signIn();
    await renderRouter({ appDir: APP_DIR, overrides: { _layout: NeutralRoot, '(tabs)/(treinos)/diario/index': CalendarStub } }, { initialUrl: '/' });
  };

  it('has the tabs Início, Treinos, Evolução and Perfil, with no Diário', async () => {
    await renderRoutes('/', { session: studentUser });

    const labels = screen.getAllByText(/^(Início|Treinos|Diário|Evolução|Perfil)$/).map((node) => node.props.children);

    expect(labels).toEqual(['Início', 'Treinos', 'Evolução', 'Perfil']);
  });

  it('tapping "Treinos" opens the calendar first', async () => {
    await open();

    await fireEvent.press(screen.getByText('Treinos'));

    expect(screen).toHavePathname('/diario');
    expect(screen.getByText('Calendário do mês')).toBeTruthy();
  });

  it('the tab uses a Lucide icon and token colors, and its stack hides the header', () => {
    const tabs = fs.readFileSync(path.join(APP_DIR, '(tabs)/_layout.tsx'), 'utf8');
    const stack = fs.readFileSync(path.join(APP_DIR, '(tabs)/(treinos)/_layout.tsx'), 'utf8');

    expect(tabs).toContain('name="(treinos)"');
    expect(tabs).toMatch(/Dumbbell/);
    expect(tabs).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(stack).toContain('headerShown: false');
  });
});
