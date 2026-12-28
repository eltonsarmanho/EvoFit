import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, Linking, Platform } from 'react-native';

import { UpdateCard } from '@/features/app-update/update-card';
import { AppApiError } from '@/services/api/errors';
import { getPublishedVersions } from '@/services/endpoints/app';
import { queryClient, resetQueryCache } from '@/services/query/query-client';

const mockStored = new Map<string, unknown>();
let mockInstalled: string | undefined = '1.0.8';
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { version: mockInstalled };
    },
  },
}));
let mockFocus: () => void = () => undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
    jest.requireActual('react').useEffect(effect, [effect]);
  },
}));
jest.mock('@/features/auth/session', () => ({
  useSession: (select: (state: unknown) => unknown) => select({ status: 'authenticated', session: { user: { id: 7 } } }),
}));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));
jest.mock('@/services/local-store/response-cache-repo', () => ({
  getResponse: async (_db: unknown, user: string, key: string) =>
    mockStored.has(`${user}:${key}`) ? { body: mockStored.get(`${user}:${key}`) } : null,
  putResponse: async (_db: unknown, user: string, key: string, body: unknown) => {
    mockStored.set(`${user}:${key}`, body);
  },
}));
jest.mock('@/services/endpoints/app', () => ({ getPublishedVersions: jest.fn() }));

const read = jest.mocked(getPublishedVersions);
const published = (ios: string | null, android: string | null = null) => read.mockResolvedValue({ ios, android });
const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
const show = async () => {
  await render(
    <QueryClientProvider client={queryClient}>
      <UpdateCard />
    </QueryClientProvider>,
  );
  await flush();
};
const card = () => screen.queryByText('Nova versão disponível');
const platform = Platform.OS;
const open = jest.spyOn(Linking, 'openURL');
const listeners: ((state: string) => void)[] = [];
jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
  listeners.push(listener as (state: string) => void);
  return { remove: () => undefined } as never;
});

beforeEach(() => {
  mockStored.clear();
  mockInstalled = '1.0.8';
  Platform.OS = 'ios';
  read.mockReset();
  open.mockReset().mockResolvedValue(undefined as never);
  listeners.length = 0;
});
afterEach(() => {
  Platform.OS = platform;
  resetQueryCache();
});

it('UPD-01, UPD-02: a newer published version shows the card with its texts', async () => {
  published('1.0.9');
  await show();

  expect(card()).toBeTruthy();
  expect(screen.getByText('Versão 1.0.9 do EvoFit na loja.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Atualizar' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Agora não' })).toBeTruthy();
});

it('UPD-01: reads again when the app comes back', async () => {
  published(null);
  await show();
  expect(card()).toBeNull();

  published('1.0.9');
  await act(async () => listeners.forEach((listener) => listener('active')));
  await flush();

  expect(card()).toBeTruthy();
});

it.each([
  ['ios', 'https://apps.apple.com/br/app/id6844738273'],
  ['android', 'https://play.google.com/store/apps/details?id=com.eltonsarmanho.evofit'],
] as const)('UPD-02, UPD-03: on %s reads its own value and opens its store', async (os, url) => {
  Platform.OS = os;
  published(os === 'ios' ? '1.0.9' : null, os === 'android' ? '1.0.9' : null);
  await show();

  await fireEvent.press(screen.getByRole('button', { name: 'Atualizar' }));

  expect(open).toHaveBeenCalledWith(url);
});

it('UPD-04, UPD-05: "Agora não" hides that version, and a newer one shows again', async () => {
  published('1.0.9');
  await show();

  await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }));
  await flush();

  expect(card()).toBeNull();
  expect([...mockStored.entries()]).toEqual([['7:update:dismissed', '1.0.9']]);

  await screen.unmount();
  resetQueryCache();
  await show();
  expect(card()).toBeNull();

  await screen.unmount();
  resetQueryCache();
  published('1.0.10');
  await show();
  expect(screen.getByText('Versão 1.0.10 do EvoFit na loja.')).toBeTruthy();
});

it.each([
  ['the same version', '1.0.8'],
  ['an older one', '1.0.7'],
  ['no value for the platform', null],
  ['a text that is not a version', 'nova'],
])('UPD-06, UPD-07: %s shows nothing', async (_name, ios) => {
  published(ios, '9.9.9');
  await show();

  expect(screen.toJSON()).toBeNull();
});

it.each([
  ['a network failure', new AppApiError('network')],
  ['an older server', new AppApiError('http', { status: 404 })],
])('UPD-07: %s shows neither card nor error', async (_name, error) => {
  read.mockRejectedValue(error);
  await show();

  expect(screen.toJSON()).toBeNull();
});

it('UPD-07: without an installed version there is nothing to compare', async () => {
  mockInstalled = undefined;
  published('1.0.9');
  await show();

  expect(screen.toJSON()).toBeNull();
});

it('UPD-08: says what to do when the store does not open', async () => {
  published('1.0.9');
  open.mockRejectedValue(new Error('no store'));
  await show();

  await fireEvent.press(screen.getByRole('button', { name: 'Atualizar' }));
  await flush();

  expect(screen.getByText('Não foi possível abrir a loja. Procure por EvoFit na loja do seu aparelho.')).toBeTruthy();
});

it('UPD-01: reads again when the Início gains focus', async () => {
  published(null);
  await show();

  published('1.0.9');
  await act(async () => mockFocus());
  await flush();

  expect(card()).toBeTruthy();
});

it('UPD-07: a later read that fails hides the card', async () => {
  published('1.0.9');
  await show();
  expect(card()).toBeTruthy();

  read.mockRejectedValue(new AppApiError('network'));
  await act(async () => mockFocus());
  await flush();

  expect(screen.toJSON()).toBeNull();
});

it('keeps the button and the action one below the other', async () => {
  published('1.0.9');
  await show();

  expect(screen.getByTestId('update-card')).not.toHaveStyle({ flexDirection: 'row' });
  const tree = JSON.stringify(screen.toJSON());
  expect(tree.indexOf('Atualizar')).toBeLessThan(tree.indexOf('Agora não'));
});
