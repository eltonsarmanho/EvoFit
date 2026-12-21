import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Slot, Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, type AlertButton } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { closeWorkout } from '@/features/training/draft-store';
import { getOutbox, startOutboxSession } from '@/features/training/outbox';
import { trainingKeys } from '@/features/training/queries';
import { inspectBeforeSignOut } from '@/features/training/sign-out';
import { concludedDraftCounts, concludedDraftDates } from '@/services/local-store/drafts-repo';
import { apiClient } from '@/services/api/client';
import { migrate } from '@/services/local-store/migrations';
import { putResponse } from '@/services/local-store/response-cache-repo';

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

async function open(saved: typeof record | null = null, later = saved) {
  fake.on('GET', DAY_PATH, { data: dayOf(saved) }, { data: dayOf(later) }, { data: dayOf(later) });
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

    // The free workout has one record: no summary of pending exercises (partial-finish edge case).
    expect(screen.queryByText('Resumo do treino', { includeHiddenElements: true })).toBeNull();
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
    // Concluded on the device: it blocks the removal and counts as done while it waits.
    expect(await concludedDraftDates(mockDb, '7')).toEqual([DATE]);
    expect(await concludedDraftCounts(mockDb, '7')).toEqual(new Map([[DATE, 1]]));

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
    expect(button('Iniciar treino')).toBeTruthy();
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

describe('FREE-10, FREE-11: after a first confirmed send', () => {
  const waiting = async () => (await concludedDraftCounts(mockDb, '7')).get(DATE) ?? 0;
  const pendingDraft = () =>
    mockDb.first<{ concluded_version: number; saved_version: number }>('SELECT concluded_version, saved_version FROM drafts');

  async function concludeOnline() {
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    fake.on('PUT', PUT_PATH, { data: record });
    // The day was read before the first send. A later read has the record.
    await open(null, record);
    await fill();
    await fireEvent.press(button('Concluir treino'));
    await answer('Concluir');
    await waitFor(() => expect(screen.getByText('Salvo no servidor')).toBeTruthy());
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: trainingKeys.cycleTrainings }));
  }

  it('an offline correction is pending again, on the screen and in the draft', async () => {
    await concludeOnline();
    await setConnection(false);

    await fireEvent.press(screen.getByRole('radio', { name: '8 de 10, Muito forte' }));
    await fireEvent.press(button('Salvar correção'));
    await flush();

    await waitFor(() => expect(screen.getByText('Pendente de envio')).toBeTruthy());
    const draft = await pendingDraft();
    expect(draft!.concluded_version).toBeGreaterThan(draft!.saved_version);
    expect(await waiting()).toBe(1);
  });

  it('a refused correction tried again is sent again', async () => {
    await concludeOnline();
    fake.on('PUT', PUT_PATH, { status: 422, data: {} }, { data: record });

    await fireEvent.press(screen.getByRole('radio', { name: '8 de 10, Muito forte' }));
    await fireEvent.press(button('Salvar correção'));
    await waitFor(() => expect(screen.getByText('O servidor recusou este registro.')).toBeTruthy());
    await fireEvent.press(button('Tentar de novo'));

    await waitFor(() => expect(screen.getByText('Salvo no servidor')).toBeTruthy());
    expect(puts()).toHaveLength(3);
  });

  it('a dropped correction shows again what the server holds', async () => {
    await concludeOnline();
    fake.on('PUT', PUT_PATH, { status: 422, data: {} });

    await fireEvent.press(screen.getByRole('radio', { name: '8 de 10, Muito forte' }));
    await fireEvent.press(button('Salvar correção'));
    await waitFor(() => expect(screen.getByText('O servidor recusou este registro.')).toBeTruthy());
    await fireEvent.press(button('Descartar'));
    await flush();

    await waitFor(() =>
      expect(screen.getByRole('radio', { name: '5 de 10, Forte' }).props.accessibilityState).toMatchObject({ checked: true }),
    );
    expect(button('Salvar correção')).toBeTruthy();
    expect(fake.callsTo('GET', DAY_PATH)).toHaveLength(2);
  });

  it('limits the note to 500 characters (FREE-06)', async () => {
    await open();

    expect(screen.getByLabelText('Observação (opcional)').props.maxLength).toBe(500);
  });
});

describe('FREE-15: a record the cycles do not tell about', () => {
  it('still blocks the removal in the diary', async () => {
    fake.on('GET', DAY_PATH, { data: dayOf(record) }, { data: dayOf(record) });
    for (const reply of [0, 1, 2]) {
      void reply;
      fake.on('GET', '/diary/exercise-executions', { data: [] });
      fake.on('GET', '/diary/calendar/month', { data: { days: [] } });
      // An ended cycle: the server still tells which dates are taken in others, not in this one.
      fake.on('GET', '/diary/calendar/cycle-trainings', {
        data: [{ cycle_id: 4, cycle_name: 'Outro', start_date: '2026-12-01', end_date: '2026-12-31', trainings: [{ template_id: 5, name: 'A', level: 1, frequency: null, exercise_count: 2, scheduled_count: 0, scheduled_dates: [] }] }],
      });
    }
    function Layout() {
      return (
        <QueryClientProvider client={client}>
          <Slot />
        </QueryClientProvider>
      );
    }
    await renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: `/diario/${DATE}` });

    await waitFor(() => expect(screen.getByText('Este treino já foi registrado. Não pode ser desagendado.')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
  });
});

describe('FREE-10: concluding from the day of the diary', () => {
  it('going back shows what waits to be sent', async () => {
    fake.on('GET', DAY_PATH, { data: dayOf(null) }, { data: dayOf(null) }, { data: dayOf(null) });
    for (const reply of [0, 1, 2]) {
      void reply;
      fake.on('GET', '/diary/exercise-executions', { data: [] });
      fake.on('GET', '/diary/calendar/month', { data: { days: [] } });
      fake.on('GET', '/diary/calendar/cycle-trainings', { data: [] });
    }
    function Layout() {
      return (
        <QueryClientProvider client={client}>
          <Stack />
        </QueryClientProvider>
      );
    }
    await renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: `/diario/${DATE}` });
    await screen.findByText('Nada registrado ainda.');
    await fireEvent.press(button('Iniciar treino'));
    await screen.findByText('O que você fez?');
    await setConnection(false);
    await fill();
    await fireEvent.press(button('Concluir treino'));
    await answer('Concluir');
    await waitFor(() => expect(screen.getByText('Pendente de envio')).toBeTruthy());

    await act(async () => router.back());

    await waitFor(() => expect(screen.getByLabelText('Duração: 40 minutos')).toBeTruthy());
    expect(screen.getByText('Pendente de envio')).toBeTruthy();
    expect(screen.queryByText('Nada registrado ainda.')).toBeNull();
  });
});

describe('FREE-05: a stored copy of the day', () => {
  it('says when it was read', async () => {
    await putResponse(mockDb, '7', `exercises:${DATE}`, dayOf(null), Date.now());
    fake.on('GET', DAY_PATH, { networkError: true });
    function Layout() {
      return (
        <QueryClientProvider client={client}>
          <Slot />
        </QueryClientProvider>
      );
    }
    await renderRouter({ appDir: APP_DIR, overrides: { _layout: Layout } }, { initialUrl: `/training/${DATE}` });

    await screen.findByText('O que você fez?');
    expect(screen.getByText(/^Dados de /)).toBeTruthy();
  });
});
