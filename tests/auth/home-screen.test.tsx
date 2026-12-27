import fs from 'fs';
import path from 'path';

import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton, type AlertOptions } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { HomeScreen } from '@/features/home/components/home-screen';
import { ProfileScreen } from '@/features/profile/components/profile-screen';
import { apiClient } from '@/services/api/client';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';
import { queryClient } from '@/services/query/query-client';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { resetFakeSecureStore } from '../support/fake-secure-store';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
// This file covers the greeting and the sign-out of the screen; its data has tests of its own (tests/home).
jest.mock('@/features/home/use-home', () => ({
  useHome: () => ({
    today: '2026-12-09',
    week: null,
    todayCard: { kind: 'unknown' },
    next: null,
    recent: null,
    status: { today: 'loading', week: 'loading' },
    stale: null,
    refresh: jest.fn(),
    retry: jest.fn(),
  }),
}));

// The watches card reads its own states (tests/watches).
jest.mock('@/features/home/components/watches-card', () => ({ WatchesCard: () => null }));
// The bell reads the server too (tests/notices).
// The new version card has its own test (app-update-notice).
jest.mock('@/features/app-update/update-card', () => {
  const { Text } = jest.requireActual('react-native');
  return { UpdateCard: () => <Text>cartão de versão</Text> };
});
jest.mock('@/features/notices/notice-bell', () => {
  const { Text } = jest.requireActual('react-native');
  return { NoticeBell: () => <Text>sino</Text> };
});
jest.mock('@/features/anamnesis/components/questionnaire-section', () => {
  const { Text } = jest.requireActual('react-native');
  return { QuestionnaireSection: () => <Text>seção do questionário</Text> };
});
jest.mock('@/features/diary/use-schedule-undo', () => ({
  useScheduleUndo: () => ({ notice: null, scheduled: jest.fn(), dismiss: jest.fn() }),
}));
jest.mock('@/features/garmin/components/garmin-card', () => ({ GarminCard: () => null }));

// "Sair" lives in the Perfil (PROF-07); the data of that screen has tests of its own (tests/profile).
jest.mock('@/features/profile/queries', () => ({ useProfile: () => ({ data: undefined, isError: false }) }));
jest.mock('@/features/profile/components/polar-card', () => ({ PolarCard: () => null }));
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useFocusEffect: jest.fn() }));

// Only the sign-out gate tests below put a database behind the screen; the rest keep the real opener.
let mockDb: TestDb | null = null;
jest.mock('@/services/local-store/expo-sqlite-db', () => {
  const actual = jest.requireActual('@/services/local-store/expo-sqlite-db');
  return { ...actual, openLocalDb: () => (mockDb ? Promise.resolve(mockDb) : actual.openLocalDb()) };
});

type Account = { id: number; name: string | null; email: string; admin: boolean; super_admin: boolean };
const student: Account = { id: 7, name: 'Maria da Silva', email: 'maria@example.com', admin: false, super_admin: false };
let fake: FakeAdapter;

function signedIn(user: Account = student) {
  sessionManager.store.setState(
    { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'refresh-1', user }, endReason: null },
    true,
  );
}

const renderProfile = () =>
  render(
    <QueryClientProvider client={queryClient}>
      <ProfileScreen />
    </QueryClientProvider>,
  );

/** The confirmation dialog the screen asked for. */
function openConfirmation() {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  return {
    alert,
    read(): { title: string | null | undefined; buttons: AlertButton[]; options: AlertOptions } {
      const [title, , buttons, options] = alert.mock.calls[0];
      return { title, buttons: buttons ?? [], options: options ?? {} };
    },
  };
}

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  fake = installFakeAdapter(apiClient);
  fake.on('POST', '/auth/mobile/logout', { status: 204 });
});
afterEach(() => {
  jest.restoreAllMocks();
  fake.uninstall();
});

describe('content (AUTH-39)', () => {
  it('BRAND-04: the Início starts with the EVOFIT lettering, above the greeting', async () => {
    signedIn();
    await render(<HomeScreen />);

    const logo = screen.getByLabelText('EvoFit');
    expect(JSON.stringify(logo.props.source)).toContain('evofit-logo-');
    expect(JSON.stringify(logo.props.source)).not.toContain('nexus');
  });

  it('shows the whole first-name greeting, and no Sair button (PROF-07)', async () => {
    signedIn();

    await render(<HomeScreen />);

    const greeting = screen.getByText('Olá, Maria!');
    expect(greeting.props.numberOfLines).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();
  });

  it('without a session shows "Olá!"', async () => {
    await render(<HomeScreen />);

    expect(screen.getByText('Olá!')).toBeTruthy();
  });

  it('a user with a null name gets "Olá!"', async () => {
    signedIn({ ...student, name: null });

    await render(<HomeScreen />);

    expect(screen.getByText('Olá!')).toBeTruthy();
  });
});

describe('logout confirmation (AUTH-33, AUTH-34, AUTH-35)', () => {
  it('tapping Sair asks "Sair da conta?" with Cancelar (cancel) and Sair (destructive), cancelable, and does not end the session yet', async () => {
    signedIn();
    const dialog = openConfirmation();
    await renderProfile();

    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    expect(dialog.alert).toHaveBeenCalledTimes(1);
    const { title, buttons, options } = dialog.read();
    expect(title).toBe('Sair da conta?');
    expect(buttons.map(({ text, style }) => ({ text, style }))).toEqual([
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive' },
    ]);
    expect(options.cancelable).toBe(true);
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });

  it('confirming Sair ends the session with the user reason exactly once', async () => {
    signedIn();
    const end = jest.spyOn(sessionManager, 'end');
    const dialog = openConfirmation();
    await renderProfile();
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    await act(async () => {
      dialog.read().buttons.find((button) => button.text === 'Sair')?.onPress?.();
    });

    expect(end).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledWith('user');
    expect(sessionManager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'user' });
  });

  it('Cancelar keeps the session and never calls end', async () => {
    signedIn();
    const end = jest.spyOn(sessionManager, 'end');
    const dialog = openConfirmation();
    await renderProfile();
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    dialog.read().buttons.find((button) => button.text === 'Cancelar')?.onPress?.();

    expect(end).not.toHaveBeenCalled();
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });

  it('dismissing the dialog (Android back or tap outside) keeps the session and never calls end', async () => {
    signedIn();
    const end = jest.spyOn(sessionManager, 'end');
    const dialog = openConfirmation();
    await renderProfile();
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    dialog.read().options.onDismiss?.();

    expect(end).not.toHaveBeenCalled();
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });
});

describe('sign-out gate (TRAIN-39, TRAIN-43)', () => {
  afterEach(() => {
    mockDb?.close();
    mockDb = null;
  });

  it('TRAIN-39: with a pending record in the database, Sair opens the unsent-records dialog and does not end the session', async () => {
    mockDb = await createSqliteDb();
    await migrate(mockDb);
    await enqueue(mockDb, String(student.id), { schedule_id: 10, exercise_id: 1, payload: '{}', now: 1 });
    signedIn();
    const end = jest.spyOn(sessionManager, 'end');
    const dialog = openConfirmation();
    await renderProfile();

    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(dialog.alert).toHaveBeenCalledTimes(1));

    const { title, buttons } = dialog.read();
    expect(title).toBe('1 registro não enviado');
    expect(buttons.map((button) => button.text)).toEqual(['Cancelar', 'Tentar enviar agora', 'Sair e descartar']);
    expect(end).not.toHaveBeenCalled();
    expect(sessionManager.store.getState().status).toBe('authenticated');
  });

  it('TRAIN-43: with an empty queue in the database it asks "Sair da conta?" and Sair ends the session', async () => {
    mockDb = await createSqliteDb();
    await migrate(mockDb);
    signedIn();
    const end = jest.spyOn(sessionManager, 'end');
    const dialog = openConfirmation();
    await renderProfile();
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(dialog.alert).toHaveBeenCalledTimes(1));
    expect(dialog.read().title).toBe('Sair da conta?');

    await act(async () => {
      dialog.read().buttons.find((button) => button.text === 'Sair')?.onPress?.();
    });

    await waitFor(() => expect(end).toHaveBeenCalledWith('user'));
  });
});

describe('theme', () => {
  it('has no literal color in any file of the home feature and uses the theme', () => {
    const root = path.join(__dirname, '../../src/features/home');
    const files = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? files(full) : /\.tsx?$/.test(entry.name) ? [full] : [];
      });
    const sources = files(root);

    expect(sources.length).toBeGreaterThan(8);
    for (const file of sources) {
      const source = fs.readFileSync(file, 'utf8');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/rgba?\(/);
    }
    expect(fs.readFileSync(path.join(root, 'components/home-screen.tsx'), 'utf8')).toContain('useTheme');
  });
});

it('HFN-01, HFN-16: the Início carries the bell and the Perfil the questionnaire', async () => {
  signedIn();
  const home = await render(
    <QueryClientProvider client={queryClient}>
      <HomeScreen />
    </QueryClientProvider>,
  );
  expect(screen.getByText('sino')).toBeTruthy();
  // UPD-02: the new version card sits on the Início.
  expect(screen.getByText('cartão de versão')).toBeTruthy();
  await home.unmount();

  await renderProfile();
  expect(screen.getByText('seção do questionário')).toBeTruthy();
});
