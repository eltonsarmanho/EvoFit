import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, BackHandler, TextInput } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { ProfileScreen } from '@/features/profile/components/profile-screen';
import { profileKeys } from '@/features/profile/queries';
import { AppApiError } from '@/services/api/errors';
import { getGarminState } from '@/services/endpoints/garmin';
import { getPolarState } from '@/services/endpoints/polar';
import { getProfile, type Profile, setPassword, updateProfile } from '@/services/endpoints/profile';
import { migrate } from '@/services/local-store/migrations';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';
import { queryClient } from '@/services/query/query-client';

import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/endpoints/profile', () => ({
  ...jest.requireActual('@/services/endpoints/profile'),
  getProfile: jest.fn(),
  updateProfile: jest.fn(),
  setPassword: jest.fn(),
}));
// A failed read is shown at once; the retry policy is shared and tested with the training reads.
jest.mock('@/features/training/queries', () => ({
  ...jest.requireActual('@/features/training/queries'),
  shouldRetry: () => false,
}));
jest.mock('@/services/endpoints/garmin', () => ({
  ...jest.requireActual('@/services/endpoints/garmin'),
  getGarminState: jest.fn(),
}));
jest.mock('@/services/endpoints/polar', () => ({
  ...jest.requireActual('@/services/endpoints/polar'),
  getPolarState: jest.fn(),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  router: { push: (to: string) => mockPush(to) },
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({
  useIsOnline: () => mockOnline,
  isOnline: () => mockOnline,
}));
let mockDb: TestDb;
jest.mock('@/services/local-store/expo-sqlite-db', () => ({
  ...jest.requireActual('@/services/local-store/expo-sqlite-db'),
  openLocalDb: () => Promise.resolve(mockDb),
}));

const read = jest.mocked(getProfile);
const write = jest.mocked(updateProfile);
const user = { id: 7, name: 'Ana Lima', email: 'ana@example.com', admin: false, super_admin: false };
const profile: Profile = {
  name: 'Ana Lima',
  email: 'ana@example.com',
  birthdate: '1990-05-20',
  gender: 'F',
  height: 168,
  weight: 62.5,
  has_password: true,
};
const saved = { ...profile, has_password: undefined };

beforeEach(async () => {
  await resetAppForTest();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockOnline = true;
  read.mockReset().mockResolvedValue(profile);
  write.mockReset();
  mockPush.mockClear();
  jest.mocked(getGarminState).mockResolvedValue({ has_credentials: true } as never);
  jest.mocked(getPolarState).mockResolvedValue({ is_authorized: false } as never);
  sessionManager.store.setState(
    { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'r', user }, endReason: null },
    true,
  );
});
afterEach(() => {
  queryClient.clear();
  mockDb.close();
});

const open = async () => {
  await render(
    <QueryClientProvider client={queryClient}>
      <ProfileScreen />
    </QueryClientProvider>,
  );
};
const press = (name: string) => act(async () => void fireEvent.press(screen.getByRole('button', { name })));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const edit = async () => {
  await open();
  await screen.findByRole('button', { name: /^Editar dados/ });
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: /^Editar dados/ })));
};

const CARD = 'Editar dados. Ana Lima, ana@example.com, 168 cm · 62,5 kg';

it('UXS-34: shows one card with the student and a list, with no main button', async () => {
  await open();

  expect(await screen.findByRole('button', { name: CARD })).toBeTruthy();
  expect(screen.getByText('AL')).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Relógio, Garmin conectado' })).toBeTruthy();
  expect(screen.getByRole('switch', { name: 'Contar descanso' })).toBeTruthy();
  for (const name of ['Trocar senha', 'Sair', 'Excluir minha conta']) expect(screen.getByRole('button', { name })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Política de privacidade' })).toBeTruthy();
});

it.each([
  [{ has_credentials: false }, false, 'Relógio, Nenhum conectado'],
  [{ has_credentials: true, is_token_valid: false }, false, 'Relógio, Entre de novo no Garmin'],
  [{ has_credentials: false }, true, 'Relógio, Polar conectado'],
  [{ has_credentials: true }, true, 'Relógio, Garmin e Polar conectados'],
])('UXS-34: the watch row says how it is', async (garmin, polar, name) => {
  jest.mocked(getGarminState).mockResolvedValue(garmin as never);
  jest.mocked(getPolarState).mockResolvedValue({ is_authorized: polar } as never);
  await open();

  expect(await screen.findByRole('button', { name })).toBeTruthy();
});

it('UXS-34: the watch row opens the watches', async () => {
  await open();

  await screen.findByRole('button', { name: 'Relógio, Garmin conectado' });
  await press('Relógio, Garmin conectado');

  expect(mockPush).toHaveBeenCalledWith('/relogios');
});

it('REL-01: the report row sits right below the personal data and opens the report', async () => {
  await open();
  await screen.findByRole('button', { name: CARD });
  const row = 'Relatório de evolução, Gerar PDF dos seus treinos';
  const rows = screen.getAllByRole('button').map((b) => String(b.props.accessibilityLabel));
  const at = (start: string) => rows.findIndex((label) => label.startsWith(start));
  expect(at(row)).toBe(at('Editar dados') + 1);
  expect(at('Relógio')).toBe(at(row) + 1);

  await press(row);

  expect(mockPush).toHaveBeenCalledWith('/relatorio');
});

it('pull to refresh reloads the profile', async () => {
  await open();
  await screen.findByRole('button', { name: CARD });

  await act(async () => void screen.getByTestId('profile-scroll').props.refreshControl.props.onRefresh());

  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
});

it('sends only what changed and says "Dados salvos." after the server answers (PROF-02)', async () => {
  let release!: (value: typeof saved) => void;
  write.mockReturnValue(new Promise((resolve) => (release = resolve)));
  await edit();
  await type('Nome', 'Ana Maria');
  await type('Altura (cm)', '170');

  await press('Salvar');
  await press('Salvar'); // ignored while the first one runs
  expect(screen.queryByText('Dados salvos.')).toBeNull();
  await act(async () => release({ ...saved, name: 'Ana Maria', height: 170 }));

  expect(write.mock.calls).toEqual([[{ name: 'Ana Maria', height: 170 }]]);
  expect(await screen.findByText('Dados salvos.')).toBeTruthy();
  expect(sessionManager.getCurrent()?.session.user.name).toBe('Ana Maria');
});

it('the new values show at once and the old copy is dropped even if the reload fails (PROF-02)', async () => {
  write.mockResolvedValue({ ...saved, height: 170 });
  await edit();
  await type('Altura (cm)', '170');
  read.mockRejectedValue(new AppApiError('network'));

  await press('Salvar');

  expect(await screen.findByLabelText(/ 170 cm ·/)).toBeTruthy();
  expect(await getResponse(mockDb, '7', 'profile')).toBeNull();
});

it('points at the field out of range and sends nothing (PROF-03)', async () => {
  await edit();
  await type('Altura (cm)', '500');

  await press('Salvar');

  expect(screen.getByText('A altura deve ficar entre 50 e 250 cm.')).toBeTruthy();
  expect(write).not.toHaveBeenCalled();
});

it('chooses the sex in a list with the chosen one marked', async () => {
  write.mockResolvedValue({ ...saved, gender: null });
  await edit();
  expect(screen.getByRole('radio', { name: 'Feminino' }).props.accessibilityState.checked).toBe(true);

  await act(async () => void fireEvent.press(screen.getByRole('radio', { name: 'Não informado' })));
  await press('Salvar');

  expect(write).toHaveBeenCalledWith({ gender: null });
});

it('without internet Salvar is disabled and says why (PROF-04)', async () => {
  mockOnline = false;
  await edit();

  expect(screen.getByRole('button', { name: 'Salvar' }).props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText('Precisa de internet.')).toBeTruthy();
});

it('a failed save keeps what was typed (PROF-05)', async () => {
  write.mockRejectedValue(new AppApiError('http', { status: 500 }));
  await edit();
  await type('Nome', 'Bia');

  await press('Salvar');

  expect(screen.getByText('Não foi possível salvar. Tente de novo.')).toBeTruthy();
  expect(screen.getByLabelText('Nome').props.value).toBe('Bia');
});

it('shows the stored copy as old when the server cannot be reached (PROF-06)', async () => {
  await putResponse(mockDb, '7', 'profile', profile, Date.now() - 60 * 60_000);
  read.mockRejectedValue(new AppApiError('network'));

  await open();

  expect(await screen.findByText(/^Atualizado há/)).toBeTruthy();
  expect(screen.getByLabelText(/^Editar dados\. Ana Lima,/)).toBeTruthy();
});

it('never shows the copy of another student', async () => {
  await putResponse(mockDb, '99', 'profile', { ...profile, name: 'Outra' }, Date.now());
  read.mockRejectedValue(new AppApiError('network'));

  await open();

  expect(await screen.findByText('Não foi possível carregar o perfil.')).toBeTruthy();
});

it('without a copy it says it could not load and offers another try (PROF-06)', async () => {
  read.mockRejectedValueOnce(new AppApiError('network'));
  await open();
  expect(await screen.findByText('Não foi possível carregar o perfil.')).toBeTruthy();

  await press('Tentar de novo');

  expect(await screen.findByLabelText(/^Editar dados\. Ana Lima,/)).toBeTruthy();
});

it('the Android back closes the form without leaving the tab', async () => {
  const listeners: Parameters<typeof BackHandler.addEventListener>[1][] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.push(listener);
    return { remove: jest.fn() };
  });
  await edit();

  let handled: boolean | null | undefined;
  await act(async () => void (handled = listeners.at(-1)?.({} as never)));

  expect(handled).toBe(true);
  await waitFor(() => expect(screen.getByRole('button', { name: /^Editar dados/ })).toBeTruthy());
});

it('offers "Trocar senha" only to an account with a password (PROF-08)', async () => {
  read.mockResolvedValue({ ...profile, has_password: false });
  await open();
  await screen.findByRole('button', { name: /^Editar dados/ });
  expect(screen.queryByRole('button', { name: 'Trocar senha' })).toBeNull();
});

it('a confirmed change closes the form with "Senha alterada." and keeps the session (PROF-10)', async () => {
  jest.mocked(setPassword).mockResolvedValue();
  await open();
  await screen.findByRole('button', { name: 'Trocar senha' });
  await press('Trocar senha');
  await type('Senha atual', 'antiga123');
  await type('Nova senha', 'nova12345');
  await type('Repita a nova senha', 'nova12345');

  await press('Salvar nova senha');

  expect(screen.getByText('Senha alterada.')).toBeTruthy();
  expect(screen.queryByLabelText('Nova senha')).toBeNull();
  expect(sessionManager.getCurrent()?.session.accessToken).toBe('a.b.c');
});

const holdSave = () => {
  let release!: (value: typeof saved) => void;
  write.mockReturnValue(new Promise((resolve) => (release = resolve)));
  return (value: typeof saved) => act(async () => release(value));
};
const backListeners = () => {
  const listeners: Parameters<typeof BackHandler.addEventListener>[1][] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.push(listener);
    return { remove: jest.fn() };
  });
  return () => act(async () => void listeners.at(-1)?.({} as never));
};

it('holds the Android back while a save is running', async () => {
  const back = backListeners();
  const release = holdSave();
  await edit();
  await type('Nome', 'Bia');
  await press('Salvar');

  await back();

  expect(screen.getByLabelText('Nome').props.value).toBe('Bia');
  await release({ ...saved, name: 'Bia' });
});

it('an answer that arrives after another student signed in changes nothing of theirs', async () => {
  const release = holdSave();
  await edit();
  await type('Nome', 'Bia');
  await press('Salvar');
  const other = { ...user, id: 9, name: 'Caio' };
  const theirs = { data: { ...profile, name: 'Caio' }, source: 'network' as const, fetchedAt: 1 };
  await act(async () => {
    sessionManager.store.setState(
      { status: 'authenticated', generation: 2, session: { accessToken: 'x.y.z', refreshToken: 'r2', user: other }, endReason: null },
      true,
    );
    queryClient.setQueryData(profileKeys.data, theirs);
  });

  await release({ ...saved, name: 'Bia' });

  expect(queryClient.getQueryData(profileKeys.data)).toEqual(theirs);
  expect(sessionManager.getCurrent()?.session.user.name).toBe('Caio');
  expect(screen.queryByText('Dados salvos.')).toBeNull();
});

it('a read still on its way never brings back the values from before the save', async () => {
  write.mockResolvedValue({ ...saved, height: 170 });
  await edit();
  let releaseOld!: (value: Profile) => void;
  read.mockReturnValueOnce(new Promise((resolve) => (releaseOld = resolve))).mockRejectedValue(new AppApiError('network'));
  await act(async () => void queryClient.refetchQueries({ queryKey: profileKeys.data }));
  const original = sessionManager.updateUser;
  jest.spyOn(sessionManager, 'updateUser').mockImplementation((generation, next) => {
    releaseOld(profile);
    original(generation, next);
  });
  await type('Altura (cm)', '170');

  await press('Salvar');

  expect(await screen.findByLabelText(/ 170 cm ·/)).toBeTruthy();
  expect(await getResponse(mockDb, '7', 'profile')).toBeNull();
});

it('after saving over the stored copy the values are no longer labelled as old', async () => {
  await putResponse(mockDb, '7', 'profile', profile, Date.now() - 60 * 60_000);
  read.mockRejectedValue(new AppApiError('network'));
  write.mockResolvedValue({ ...saved, height: 170 });
  await edit();
  await type('Altura (cm)', '170');

  await press('Salvar');

  expect(screen.getByLabelText(/ 170 cm ·/)).toBeTruthy();
  expect(screen.queryByText(/^Atualizado há/)).toBeNull();
});

it('without internet the banner does not promise a queue', async () => {
  mockOnline = false;
  await open();

  expect(screen.getByText('Sem conexão. Para salvar ou sincronizar, conecte-se à internet.')).toBeTruthy();
});

it('HARD-07: a form that opens takes the screen reader, and a refused save goes to the field', async () => {
  const moved = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
  const focus = jest.spyOn(TextInput.prototype as unknown as { focus: () => void }, 'focus');
  await edit();
  expect(screen.getByRole('header', { name: 'Editar dados' })).toBeTruthy();
  expect(moved).toHaveBeenCalledWith(expect.anything(), 'focus');
  focus.mockClear();

  await type('Altura (cm)', '10');
  await press('Salvar');

  expect((focus.mock.contexts[0] as { props: { accessibilityLabel: string } }).props.accessibilityLabel).toBe('Altura (cm)');
});

it('HARD-07: "Atualizar" on the title reads the profile again', async () => {
  await open();
  await screen.findByRole('button', { name: /^Editar dados/ });
  read.mockClear();

  await act(async () => void fireEvent(screen.getByRole('header', { name: 'Perfil' }), 'accessibilityAction'));

  await waitFor(() => expect(read).toHaveBeenCalled());
});

it('HARD-07: the same refusal is spoken again after a correction', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  await edit();
  announce.mockClear();

  await type('Altura (cm)', '10');
  await press('Salvar');
  await type('Altura (cm)', '11');
  await press('Salvar');

  expect(announce.mock.calls).toEqual([['A altura deve ficar entre 50 e 250 cm.'], ['A altura deve ficar entre 50 e 250 cm.']]);
});

it('HARD-07: the load failure is spoken by the screen reader', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announce.mockClear();
  read.mockRejectedValue(new Error('x'));
  await open();

  await waitFor(() => expect(announce).toHaveBeenCalledWith('Não foi possível carregar o perfil.'));
});

it('offers the privacy policy and the account deletion (ACDEL-01)', async () => {
  await render(
    <QueryClientProvider client={queryClient}>
      <ProfileScreen />
    </QueryClientProvider>,
  );

  expect(screen.getByRole('link', { name: 'Política de privacidade' })).toBeTruthy();
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Excluir minha conta' })));
  expect(screen.getByLabelText('Sua senha')).toBeTruthy();
});
