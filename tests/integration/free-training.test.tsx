import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, type AlertButton } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { closeWorkout } from '@/features/training/draft-store';
import { getOutbox, startOutboxSession } from '@/features/training/outbox';
import { inspectBeforeSignOut } from '@/features/training/sign-out';
import { apiClient } from '@/services/api/client';
import { migrate } from '@/services/local-store/migrations';

import { installFakeAdapter, type FakeAdapter } from '../support/fake-adapter';
import { resetFakeSecureStore } from '../support/fake-secure-store';
import { APP_DIR } from '../support/render-routes';
import { resetAppForTest } from '../support/reset-app';
import { createSqliteDb, type TestDb } from '../support/sqlite-db';


let mockDb: TestDb;

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
jest.mock('@/services/local-store/expo-sqlite-db', () => ({ openLocalDb: () => Promise.resolve(mockDb) }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve()) }));


const DATE = '2026-12-04';
const DAY_PATH = `/diary/exercises/${DATE}`;
const PUT_PATH = '/diary/free-workouts/10';
const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const record = { activities: ['corrida', 'alongamento'], duration_minutes: 40, effort: 5, note: null };
const dayOf = (saved: typeof record | null) => ({ schedule_id: 10, training_type: 'Treino Livre', date: DATE, exercises: [], free: { record: saved } });

let fake: FakeAdapter;
let client: QueryClient;
let stopSync: () => void;
let alert: jest.SpyInstance;

const netInfoAdd = NetInfo.addEventListener as unknown as jest.Mock;
async function setConnection(online: boolean) {
  const handler = netInfoAdd.mock.calls.at(-1)?.[0] as (reading: { isConnected: boolean; isInternetReachable: boolean }) => void;
  await act(async () => handler({ isConnected: online, isInternetReachable: online }));
}
async function flush(rounds = 300) {
  await act(async () => {
    for (let i = 0; i < rounds; i += 1) await Promise.resolve();
  });
}
const puts = () => fake.callsTo('PUT', PUT_PATH).map((call) => call.json);

async function open(saved: typeof record | null = null) {
  fake.on('GET', DAY_PATH, { data: dayOf(saved) }, { data: dayOf(saved) }, { data: dayOf(saved) });
  function Layout() {
    return (
      <QueryClientProvider client={client}>
        <Slot />
      </QueryClientProvider>
    );
  }
  await renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: `/training/${DATE}` });
  await screen.findByText('O que você fez?');
}

const button = (name: string) => screen.getByRole('button', { name });
const disabled = (name: string) => button(name).props.accessibilityState.disabled;
const mark = (name: string) => fireEvent.press(screen.getByRole('checkbox', { name }));

async function fill() {
  await mark('Corrida');
  await mark('Alongamento');
  await fireEvent.changeText(screen.getByLabelText('Duração (minutos)'), '40');
  await fireEvent.press(screen.getByRole('radio', { name: '5 de 10, Forte' }));
}

/** Presses a button of the last alert. */
async function answer(text: string) {
  const buttons = alert.mock.calls.at(-1)?.[2] as AlertButton[];
  await act(async () => buttons.find((item) => item.text === text)?.onPress?.());
  await flush();
}

beforeEach(async () => {
  resetFakeSecureStore();
  await resetAppForTest();
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  fake = installFakeAdapter(apiClient, { maxCalls: 100 });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  closeWorkout();
  netInfoAdd.mockClear();
  sessionManager.store.setState(
    { status: 'authenticated', generation: 1, session: { accessToken: 'a.b.c', refreshToken: 'r', user }, endReason: null },
    true,
  );
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  stopSync = startOutboxSession();
  await flush();
  await setConnection(true);
});
afterEach(async () => {
  await setConnection(true);
  stopSync();
  getOutbox().stop();
  jest.restoreAllMocks();
  fake.uninstall();
  mockDb.close();
});

describe('FREE-05, FREE-06, FREE-07: the form', () => {
  it('offers the activities by group, with several marks, and says what is missing', async () => {
    await open();

    for (const group of ['Força', 'Aeróbico', 'Flexibilidade', 'Equilíbrio e coordenação', 'Esportes']) {
      expect(screen.getByRole('header', { name: group })).toBeTruthy();
    }
    expect(screen.getAllByRole('checkbox')).toHaveLength(25);
    expect(screen.getAllByRole('radio')).toHaveLength(11);
    expect(disabled('Concluir treino')).toBe(true);
    expect(screen.getByText(/Para concluir, marque ao menos uma atividade/)).toBeTruthy();

    await fill();

    expect(screen.getByRole('checkbox', { name: 'Corrida' }).props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByRole('checkbox', { name: 'Yoga' }).props.accessibilityState).toEqual({ checked: false });
    expect(screen.getByText('✓ Corrida')).toBeTruthy();
    expect(screen.queryByText(/Para concluir/)).toBeNull();
    expect(disabled('Concluir treino')).toBe(false);

    await mark('Corrida');
    expect(screen.getByRole('checkbox', { name: 'Corrida' }).props.accessibilityState).toEqual({ checked: false });
  });

  it('refuses a duration out of bounds', async () => {
    await open();
    await fill();

    await fireEvent.changeText(screen.getByLabelText('Duração (minutos)'), '601');

    expect(screen.getByText('Use um número de 1 a 600.')).toBeTruthy();
    expect(disabled('Concluir treino')).toBe(true);
  });

  it('explains the groups and the effort in "Como ler" (FREE-12)', async () => {
    await open();

    await fireEvent.press(button('Como ler: atividades e esforço'));

    expect(screen.getByText(/Aeróbico: Movimento contínuo/)).toBeTruthy();
    expect(screen.getByText(/de 0 \(repouso\) a 10 \(máximo\). Responda/)).toBeTruthy();
  });
});

describe('FREE-08, FREE-09: concluding', () => {
  it('asks first, writes nothing before the answer, and says saved only after the server', async () => {
    const reply = Promise.withResolvers<void>();
    fake.on('PUT', PUT_PATH, { data: record, wait: reply.promise });
    await open();
    await fill();

    await fireEvent.press(button('Concluir treino'));
    await flush();
    expect(alert.mock.calls[0][0]).toBe('Concluir o treino?');
    expect(await inspectBeforeSignOut('7')).toEqual({ unsent: 0 });
    expect(puts()).toHaveLength(0);

    await answer('Concluir');

    expect(puts()).toEqual([record]);
    expect(screen.queryByText('Salvo no servidor')).toBeNull();
    reply.resolve();
    await waitFor(() => expect(screen.getByText('Salvo no servidor')).toBeTruthy());
    expect(disabled('Salvar correção')).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Corrida' }).props.accessibilityState).toEqual({ checked: true });
  });
});

describe('FREE-10, FREE-19: without internet', () => {
  it('stays on the device, counts on sign out and is sent when the connection returns', async () => {
    await open();
    await setConnection(false);
    await fill();
    await fireEvent.press(button('Concluir treino'));
    await answer('Concluir');

    await waitFor(() => expect(screen.getByText('Pendente de envio')).toBeTruthy());
    expect(puts()).toHaveLength(0);
    expect(await inspectBeforeSignOut('7')).toEqual({ unsent: 1 });

    fake.on('PUT', PUT_PATH, { data: record });
    await setConnection(true);

    await waitFor(() => expect(screen.getByText('Salvo no servidor')).toBeTruthy());
    expect(puts()).toEqual([record]);
    expect(await inspectBeforeSignOut('7')).toEqual({ unsent: 0 });
  });

  it('a refused record can be tried again or dropped', async () => {
    fake.on('PUT', PUT_PATH, { status: 422, data: {} });
    await open();
    await fill();
    await fireEvent.press(button('Concluir treino'));
    await answer('Concluir');

    await waitFor(() => expect(screen.getByText('O servidor recusou este registro.')).toBeTruthy());
    await fireEvent.press(button('Descartar'));
    await flush();

    await waitFor(() => expect(button('Concluir treino')).toBeTruthy());
    expect(await inspectBeforeSignOut('7')).toEqual({ unsent: 0 });
    expect(screen.getByRole('checkbox', { name: 'Corrida' }).props.accessibilityState).toEqual({ checked: false });
  });
});

describe('FREE-11: correcting a concluded record', () => {
  it('starts from what is recorded and sends the new values without asking', async () => {
    fake.on('PUT', PUT_PATH, { data: record });
    await open(record);

    expect(screen.getByText('Salvo no servidor')).toBeTruthy();
    expect(screen.getByLabelText('Duração (minutos)').props.value).toBe('40');
    expect(disabled('Salvar correção')).toBe(true);

    await fireEvent.press(screen.getByRole('radio', { name: '8 de 10, Muito forte' }));
    await fireEvent.changeText(screen.getByLabelText('Observação (opcional)'), 'puxado');
    await fireEvent.press(button('Salvar correção'));
    await flush();

    expect(alert).not.toHaveBeenCalled();
    expect(puts()).toEqual([{ ...record, effort: 8, note: 'puxado' }]);
    await waitFor(() => expect(screen.getByText('Salvo no servidor')).toBeTruthy());
    await waitFor(() => expect(disabled('Salvar correção')).toBe(true));
    expect(screen.getByRole('radio', { name: '8 de 10, Muito forte' }).props.accessibilityState).toMatchObject({ checked: true });
  });
});

describe('FREE-14, FREE-15: the day in the diary', () => {
  const cyclesOf = (concluded: boolean) => [
    {
      cycle_id: 3,
      cycle_name: 'Ciclo',
      start_date: '2026-12-01',
      end_date: '2026-12-31',
      trainings: [],
      free_training: {
        template_id: 99,
        name: 'Treino Livre',
        scheduled_count: 1,
        scheduled_dates: [{ date: DATE, has_executions: concluded, completed: concluded }],
      },
    },
  ];

  async function openDiary(saved: typeof record | null) {
    const days = [{ date: DATE, scheduled_training: 'Treino Livre', completed: saved !== null }];
    fake.on('GET', DAY_PATH, { data: dayOf(saved) }, { data: dayOf(saved) }, { data: dayOf(saved) });
    for (const reply of [0, 1, 2]) {
      void reply;
      fake.on('GET', '/diary/exercise-executions', { data: [] });
      fake.on('GET', '/diary/calendar/month', { data: { days } });
      fake.on('GET', '/diary/calendar/cycle-trainings', { data: cyclesOf(saved !== null) });
    }
    function Layout() {
      return (
        <QueryClientProvider client={client}>
          <Slot />
        </QueryClientProvider>
      );
    }
    await renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: `/diario/${DATE}` });
    await screen.findByText('Treino Livre', { includeHiddenElements: true });
  }

  it('shows what was done and offers no removal', async () => {
    await openDiary({ ...record, note: 'leve' as never });

    expect(screen.getByLabelText('Atividades: Corrida, Alongamento')).toBeTruthy();
    expect(screen.getByLabelText('Duração: 40 minutos')).toBeTruthy();
    expect(screen.getByLabelText('Esforço: 5 de 10, Forte')).toBeTruthy();
    expect(screen.getByLabelText('Observação: leve')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Este treino já foi registrado. Não pode ser desagendado.')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
    expect(screen.queryByText('Pendente de envio')).toBeNull();
  });

  it('without a record says so and can be removed', async () => {
    await openDiary(null);

    expect(screen.getByText('Nada registrado ainda.')).toBeTruthy();
    await waitFor(() => expect(button('Remover agendamento')).toBeTruthy());
    expect(button('Abrir treino')).toBeTruthy();
  });

  it('a record waiting to be sent shows as pending and blocks the removal', async () => {
    await setConnection(false);
    await mockDb.run(
      `INSERT INTO drafts (user_id, schedule_id, exercise_id, workout_date, loads, checked, concluded_version, saved_version, dirty, updated_at)
       VALUES ('7', 10, 0, ?, ?, '[]', 1, 0, 0, ?)`,
      [DATE, JSON.stringify(record), Date.now()],
    );

    await openDiary(null);

    expect(screen.getByText('Pendente de envio')).toBeTruthy();
    expect(screen.getByLabelText('Duração: 40 minutos')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
  });
});
