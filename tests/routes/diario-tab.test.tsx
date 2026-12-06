import fs from 'fs';
import path from 'path';

import { Slot } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { getOutbox } from '@/features/training/outbox';
import { migrate } from '@/services/local-store/migrations';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR, renderRoutes, studentUser } from '../support/render-routes';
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

describe('DIARY-01: Diário tab', () => {
  it('shows the tabs Início, Treinos and Diário, in that order', async () => {
    await renderRoutes('/', { session: studentUser });

    const labels = screen.getAllByText(/^(Início|Treinos|Diário)$/).map((node) => node.props.children);

    expect(labels).toEqual(['Início', 'Treinos', 'Diário']);
  });

  it('tapping "Diário" opens diario/index', async () => {
    sessionManager.store.setState(
      { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'refresh-1', user: studentUser }, endReason: null },
      true,
    );
    await renderRouter({ appDir: APP_DIR, overrides: { _layout: Slot, '(tabs)/diario/index': CalendarStub } }, { initialUrl: '/' });

    await fireEvent.press(screen.getByText('Diário'));

    expect(screen).toHavePathname('/diario');
    expect(screen.getByText('Calendário do mês')).toBeTruthy();
  });

  it('the tab uses a Lucide icon and the stack hides the header with index and [date]', () => {
    const tabs = fs.readFileSync(path.join(APP_DIR, '(tabs)/_layout.tsx'), 'utf8');
    const stack = fs.readFileSync(path.join(APP_DIR, '(tabs)/diario/_layout.tsx'), 'utf8');

    expect(tabs).toMatch(/CalendarDays/);
    expect(tabs).toContain('name="diario"');
    expect(tabs).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(stack).toContain('<Stack');
    expect(stack).toContain('headerShown: false');
    expect(stack).toContain('name="index"');
    expect(stack).toContain('name="[date]"');
  });
});
