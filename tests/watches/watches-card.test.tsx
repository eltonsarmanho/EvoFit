import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { WatchesCard } from '@/features/home/components/watches-card';
import { useGarminState, useGarminSync } from '@/features/garmin/sync';
import { usePolar, usePolarState } from '@/features/profile/polar';

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), router: { push: jest.fn() } }));
jest.mock('@/features/garmin/sync', () => ({ useGarminState: jest.fn(), useGarminSync: jest.fn() }));
jest.mock('@/features/profile/polar', () => ({ usePolarState: jest.fn(), usePolar: jest.fn() }));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true }));

const garminState = jest.mocked(useGarminState);
const polarState = jest.mocked(usePolarState);

const garmin = (data: object | undefined) => garminState.mockReturnValue({ data, dataUpdatedAt: 0 } as never);
const polar = (data: object | undefined) => polarState.mockReturnValue({ data, dataUpdatedAt: 0 } as never);
const GARMIN_ON = { has_credentials: true, is_token_valid: true, last_successful_sync: null };
const GARMIN_OFF = { has_credentials: false };
const POLAR_ON = { is_authorized: true, last_successful_sync: null };
const POLAR_OFF = { is_authorized: false };

const garminCard = () => screen.queryByRole('button', { name: /^Relógio Garmin\./ });
const polarCard = () => screen.queryByRole('button', { name: /^Relógio Polar\./ });
const invite = () => screen.queryByRole('button', { name: /^Conecte seu relógio\./ });
const neutral = () => screen.queryByRole('button', { name: /^Relógios\./ });
const switchLink = () => screen.queryByRole('link', { name: 'Trocar de relógio' });
const TWO = 'Dois relógios conectados. Use só um para o treino não ser contado duas vezes.';

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useGarminSync).mockReturnValue({ phase: 'idle', newCount: 0 });
  jest.mocked(usePolar).mockReturnValue({ phase: 'idle', newCount: 0, link: 'idle' } as never);
});

it('goes back to the invitation, a dashed card, once the watch is disconnected (WATCH-02, 11)', async () => {
  garmin(GARMIN_OFF);
  polar(POLAR_ON);
  const view = await render(<WatchesCard />);
  expect(polarCard()).toBeTruthy();

  polar(POLAR_OFF);
  await view.rerender(<WatchesCard />);

  expect(polarCard()).toBeNull();
  expect(switchLink()).toBeNull();
  expect(StyleSheet.flatten(invite()?.props.style).borderStyle).toBe('dashed');
});

describe('one connected watch (WATCH-01, 04)', () => {
  it('shows only the Garmin card, with the link to change the watch', async () => {
    garmin(GARMIN_ON);
    polar(POLAR_OFF);
    await render(<WatchesCard />);

    expect(garminCard()).toBeTruthy();
    expect(polarCard()).toBeNull();
    expect(invite()).toBeNull();
    expect(switchLink()).toBeTruthy();
    expect(screen.queryByText(TWO)).toBeNull();
  });

  it('shows only the Polar card, with the link to change the watch', async () => {
    garmin(GARMIN_OFF);
    polar(POLAR_ON);
    await render(<WatchesCard />);

    expect(polarCard()).toBeTruthy();
    expect(garminCard()).toBeNull();
    expect(switchLink()).toBeTruthy();
  });

  it('a Garmin whose login expired is still the student watch, and the card says so', async () => {
    garmin({ has_credentials: true, is_token_valid: false });
    polar(POLAR_OFF);
    await render(<WatchesCard />);

    expect(screen.getByRole('button', { name: 'Relógio Garmin. Conexão expirada. Entre de novo.' })).toBeTruthy();
    expect(invite()).toBeNull();
  });

  it('a known connected watch shows even while the other state is unknown', async () => {
    garmin(GARMIN_ON);
    polar(undefined);
    await render(<WatchesCard />);

    expect(garminCard()).toBeTruthy();
    expect(neutral()).toBeNull();
  });

  it('"Trocar de relógio" opens the choice, with a touch target of at least 44 pt', async () => {
    garmin(GARMIN_ON);
    polar(POLAR_OFF);
    await render(<WatchesCard />);

    expect(StyleSheet.flatten(switchLink()!.props.style).minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(switchLink()!);
    expect(router.push).toHaveBeenCalledWith('/relogios');
  });
});

describe('two connected watches (WATCH-05)', () => {
  it('shows both cards and the warning, and no link to change', async () => {
    garmin(GARMIN_ON);
    polar(POLAR_ON);
    await render(<WatchesCard />);

    expect(garminCard()).toBeTruthy();
    expect(polarCard()).toBeTruthy();
    expect(screen.getByText(TWO)).toBeTruthy();
    expect(switchLink()).toBeNull();
  });
});

describe('no watch (WATCH-02)', () => {
  it('shows only the invitation, which opens the choice', async () => {
    garmin(GARMIN_OFF);
    polar(POLAR_OFF);
    await render(<WatchesCard />);

    expect(screen.getByRole('button', { name: 'Conecte seu relógio. Garmin ou Polar. Seus treinos aparecem aqui.' })).toBeTruthy();
    expect(garminCard()).toBeNull();
    expect(polarCard()).toBeNull();
    expect(switchLink()).toBeNull();
    await fireEvent.press(invite()!);
    expect(router.push).toHaveBeenCalledWith('/relogios');
  });
});

describe('states not known yet (WATCH-03)', () => {
  it.each([
    ['both unread', undefined, undefined],
    ['the Garmin unread, the Polar not connected', undefined, POLAR_OFF],
    ['the Garmin not connected, the Polar unread', GARMIN_OFF, undefined],
  ])('%s: a neutral card, never the invitation', async (_name, g, p) => {
    garmin(g);
    polar(p);
    await render(<WatchesCard />);

    expect(screen.getByRole('button', { name: 'Relógios. Toque para ver a conexão.' })).toBeTruthy();
    expect(invite()).toBeNull();
    expect(garminCard()).toBeNull();
    expect(polarCard()).toBeNull();
    await fireEvent.press(neutral()!);
    expect(router.push).toHaveBeenCalledWith('/relogios');
  });
});
