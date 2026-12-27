import { fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { getGarminState } from '@/services/endpoints/garmin';
import { getPolarState } from '@/services/endpoints/polar';
import { queryClient } from '@/services/query/query-client';

import { resetFakeSecureStore } from '../support/fake-secure-store';
import { renderRoutes, studentUser } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/endpoints/garmin', () => ({
  ...jest.requireActual('@/services/endpoints/garmin'),
  getGarminState: jest.fn(),
}));
jest.mock('@/services/endpoints/polar', () => ({
  getPolarState: jest.fn(),
  syncPolarActivities: jest.fn(),
  startPolarConnection: jest.fn(),
  completePolarConnection: jest.fn(),
  disconnectPolar: jest.fn(),
}));
jest.mock('@/features/training/queries', () => ({
  ...jest.requireActual('@/features/training/queries'),
  shouldRetry: () => false,
}));

const garmin = jest.mocked(getGarminState);
const polar = jest.mocked(getPolarState);
const ONLY_ONE = 'Só um relógio fica conectado. Ao conectar outro, o atual é desconectado. As atividades já sincronizadas continuam no histórico.';

function watches(garminState: object, polarState: object) {
  garmin.mockResolvedValue(garminState as never);
  polar.mockResolvedValue(polarState as never);
}

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  queryClient.clear();
  garmin.mockReset();
  polar.mockReset();
});

describe('the Relógios screen (WATCH-06)', () => {
  it('has the choice text and one entry for each watch', async () => {
    watches({ has_credentials: false }, { is_authorized: false });
    await renderRoutes('/relogios', { session: studentUser });

    expect(await screen.findByRole('button', { name: 'Relógio Garmin. Conecte para ver seus treinos aqui.' })).toBeTruthy();
    expect(screen.getByText('Escolha qual relógio conectar para ver seus treinos no EvoFit.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Relógio Polar\./ })).toBeTruthy();
    expect(screen.queryByText(ONLY_ONE)).toBeNull();
  });

  it('says only one watch stays connected while a watch is connected', async () => {
    watches({ has_credentials: false }, { is_authorized: true, last_successful_sync: null });
    await renderRoutes('/relogios', { session: studentUser });

    expect(await screen.findByText(ONLY_ONE)).toBeTruthy();
  });

  it('opens the screen of the watch that is touched', async () => {
    watches({ has_credentials: false }, { is_authorized: false });
    await renderRoutes('/relogios', { session: studentUser });

    await fireEvent.press(await screen.findByRole('button', { name: /^Relógio Polar\./ }));
    expect(screen).toHavePathname('/relogio-polar');
  });
});

describe('the Início watch card through the real routes (WATCH-02, 04)', () => {
  it('shows the invitation with no watch, and it opens the choice', async () => {
    watches({ has_credentials: false }, { is_authorized: false });
    await renderRoutes('/', { session: studentUser });

    await fireEvent.press(await screen.findByRole('button', { name: /^Conecte seu relógio\./ }, { timeout: 5000 }));
    await waitFor(() => expect(screen).toHavePathname('/relogios'));
  });

  it('shows only the connected watch, and changing it lives on its screen (UXS-30)', async () => {
    watches({ has_credentials: false }, { is_authorized: true, last_successful_sync: null });
    await renderRoutes('/', { session: studentUser });

    expect(await screen.findByRole('button', { name: /^Relógio Polar\./ }, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Relógio Garmin\./ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Trocar de relógio' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: /^Relógio Polar\./ }));
    await fireEvent.press(await screen.findByRole('link', { name: 'Trocar de relógio' }));
    await waitFor(() => expect(screen).toHavePathname('/relogios'));
  });
});
