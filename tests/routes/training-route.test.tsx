import { AccessibilityInfo, FlatList } from 'react-native';
import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Slot, Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, Dimensions } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { closeWorkout } from '@/features/training/draft-store';
import * as useWorkoutModule from '@/features/training/use-workout';
import { getDayExercises, type DayExercise, type DayExercises } from '@/services/endpoints/diary';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { getOutboxItem } from '@/services/local-store/outbox-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { safeAreaEdges, shownHeaders, shownTitles } from '../support/stack-header';

const APP_DIR = path.resolve(__dirname, '../../src/app');
const DATE = '2026-12-04';

let mockDb: TestDb;
let mockOnline = true;
const mockKick = jest.fn();

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({
    kick: mockKick,
    subscribe: () => () => undefined,
    exclusive: (task: (isCurrent: () => boolean) => unknown) => task(() => true),
  }),
  startOutboxSession: () => () => undefined,
}));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline, isOnline: () => mockOnline }));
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
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  getDayExercises: jest.fn(),
  deleteExecution: jest.fn(() => Promise.resolve()),
}));
// The real hook by default; individual tests replace it to pin one status (and `mockRestore` is not needed).
jest.mock('@/features/training/use-workout', () => {
  const actual = jest.requireActual('@/features/training/use-workout');
  return { ...actual, useWorkout: jest.fn(actual.useWorkout) };
});

const getDay = jest.mocked(getDayExercises);
const useWorkout = jest.mocked(useWorkoutModule.useWorkout);
const realUseWorkout = jest.requireActual('@/features/training/use-workout').useWorkout as typeof useWorkoutModule.useWorkout;

function exercise(id: number, order: number): DayExercise {
  return {
    id,
    exercise_name: `Exercício ${id}`,
    category: null,
    details: null,
    weight: '40',
    last_session_weight: null,
    last_session_date: null,
    planned_sets: 3,
    planned_reps: '10',
    urls: null,
    order,
  };
}
const day: DayExercises = { schedule_id: 10, training_type: 'Treino A', date: DATE, exercises: [exercise(1, 1), exercise(2, 2), exercise(3, 3)] };

type WorkoutView = ReturnType<typeof useWorkoutModule.useWorkout>;
function pinned(overrides: Partial<WorkoutView>): WorkoutView {
  return {
    status: 'loading',
    message: null,
    training: null,
    exercises: [],
    source: null,
    fetchedAt: null,
    progress: { done: 0, total: 0, text: '0 de 0 exercícios' },
    allSaved: false,
    concluded: false,
    skipped: 0,
    canSkip: false,
    refetch: jest.fn(),
    ...overrides,
  } as WorkoutView;
}

let client: QueryClient;
function Layout() {
  return (
    <QueryClientProvider client={client}>
      <Slot />
    </QueryClientProvider>
  );
}

function StackLayout() {
  return (
    <QueryClientProvider client={client}>
      <Stack screenOptions={{ headerShown: false }} />
    </QueryClientProvider>
  );
}

async function open(url = `/training/${DATE}`, layout: () => React.JSX.Element = Layout) {
  sessionManager.store.setState(
    {
      status: 'authenticated',
      generation: 1,
      session: { accessToken: 'a.b.c', refreshToken: 'r', user: { id: 7, name: 'Maria', email: 'm@example.com', admin: false, super_admin: false } },
      endReason: null,
    },
    true,
  );
  return renderRouter({ appDir: APP_DIR, overrides: { _layout: layout } }, { initialUrl: url });
}

async function settle() {
  await act(async () => {
    for (let i = 0; i < 30; i += 1) await Promise.resolve();
  });
}

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockOnline = true;
  mockKick.mockReset();
  getDay.mockReset();
  useWorkout.mockReset();
  useWorkout.mockImplementation(realUseWorkout);
  closeWorkout();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(async () => {
  await settle();
  closeWorkout();
  mockDb.close();
});

describe('TRAIN-01, TRAIN-02, TRAIN-03, TRAIN-22: screen states', () => {
  it('loading shows an indicator', async () => {
    useWorkout.mockReturnValue(pinned({ status: 'loading' }));
    await open();

    expect(screen.getByLabelText('Carregando treino')).toBeTruthy();
  });

  it.each([
    ['none', 'Nenhum treino agendado para este dia.'],
    ['invalid', 'Data inválida.'],
    ['offline-empty', 'Sem conexão e este treino ainda não foi baixado.'],
    ['error', 'Não foi possível carregar o treino.'],
  ] as const)('%s shows "%s"', async (status, message) => {
    useWorkout.mockReturnValue(pinned({ status, message }));
    await open();

    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Marcar todas as séries', includeHiddenElements: true })).toBeNull();
  });

  it.each(['error', 'offline-empty'] as const)('%s offers "Tentar de novo", which refetches', async (status) => {
    const refetch = jest.fn();
    useWorkout.mockReturnValue(pinned({ status, message: 'Não foi possível carregar o treino.', refetch }));
    await open();

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('the state screens scroll, so a large font never hides the button (HARD-06)', async () => {
    useWorkout.mockReturnValue(pinned({ status: 'error', message: 'Não foi possível carregar o treino.' }));
    await open();
    let node = screen.getByRole('button', { name: 'Tentar de novo' }).parent;
    while (node && node.type !== 'RCTScrollView') node = node.parent;

    expect(node).not.toBeNull();
  });

  it('a day with nothing to execute has no retry button', async () => {
    useWorkout.mockReturnValue(pinned({ status: 'none', message: 'Nenhum treino agendado para este dia.' }));
    await open();

    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it('the screen gets the date from the route and the route carries only the date', async () => {
    useWorkout.mockReturnValue(pinned({ status: 'loading' }));
    await open();

    expect(useWorkout).toHaveBeenCalledWith(DATE);
    expect(screen).toHavePathname(`/training/${DATE}`);
    expect(screen).toHaveSearchParams({ date: DATE });
  });

  it('the real hook with an invalid date shows "Data inválida."', async () => {
    await open('/training/2026-13-45');

    expect(await screen.findByText('Data inválida.')).toBeTruthy();
    expect(getDay).not.toHaveBeenCalled();
  });

  it('the real hook with nothing scheduled (404) shows the empty-day message', async () => {
    const { AppApiError } = jest.requireActual('@/services/api/errors');
    getDay.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await open();

    expect(await screen.findByText('Nenhum treino agendado para este dia.')).toBeTruthy();
  });
});

describe('TRAIN-21: data from the device', () => {
  const ready = (overrides: Partial<WorkoutView>) =>
    pinned({
      status: 'ready',
      exercises: day.exercises,
      training: { scheduleId: 10, type: 'Treino A', date: DATE },
      progress: { done: 0, total: 3, text: '0 feitos' },
      ...overrides,
    });

  it('stored data shows "Dados de <data e hora>"', async () => {
    const fetchedAt = new Date(2026, 11, 3, 9, 5).getTime();
    useWorkout.mockReturnValue(ready({ source: 'cache', fetchedAt }));
    await open();

    expect(screen.getByText('Dados de 03/12/2026 09:05')).toBeTruthy();
  });

  it('data from the network shows no seal', async () => {
    useWorkout.mockReturnValue(ready({ source: 'network', fetchedAt: Date.now() }));
    await open();

    expect(screen.queryByText(/^Dados de /)).toBeNull();
  });

  it('TRAIN-35: shows the offline banner only without a connection', async () => {
    useWorkout.mockReturnValue(ready({ source: 'network', fetchedAt: 1 }));
    mockOnline = false;
    await open();

    expect(screen.getByText(/^Sem conexão\. Seus registros/)).toBeTruthy();
  });
});

describe('TRAIN-10, TRAIN-11, TRAIN-12: one exercise at a time', () => {
  async function openReady() {
    getDay.mockResolvedValue(day);
    await open();
    await screen.findByText('Exercício 1 de 3');
  }
  const pager = () => screen.getByTestId('exercise-pager');
  const swipeTo = async (index: number) =>
    fireEvent(pager(), 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: index * Dimensions.get('window').width, y: 0 } } });

  it('shows the progress bar and the first exercise, with "Anterior" disabled', async () => {
    await openReady();

    expect(screen.getByText('0 feitos')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Exercício anterior' }).props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByRole('button', { name: 'Exercício seguinte' }).props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('"Próximo" and "Anterior" change the exercise', async () => {
    await openReady();

    await fireEvent.press(screen.getByRole('button', { name: 'Exercício seguinte' }));
    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício seguinte' }));
    expect(screen.getByText('Exercício 3 de 3')).toBeTruthy();
    // The summary is one page after the last exercise (PART-01).
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício seguinte' }));
    expect(screen.getAllByText('Resumo do treino').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Exercício seguinte' })).toBeNull();

    await swipeTo(2);
    expect(screen.getByText('Exercício 3 de 3')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício anterior' }));
    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
  });

  it('swiping changes the exercise', async () => {
    await openReady();

    await swipeTo(2);
    expect(screen.getByText('Exercício 3 de 3')).toBeTruthy();
    await swipeTo(1);
    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
  });

  it('a typed load survives going to another exercise and back', async () => {
    await openReady();

    await fireEvent.changeText(screen.getAllByLabelText('Carga (kg)')[0], '55');
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício seguinte' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício anterior' }));
    await settle();

    expect(screen.getAllByLabelText('Carga (kg)')[0].props.value).toBe('55');
  });

  it('hides the pages out of view from the screen reader (HARD-07)', async () => {
    await openReady();
    const hidden = (position: number) =>
      screen.getByTestId(`exercise-page-${position}`, { includeHiddenElements: true }).props.accessibilityElementsHidden;

    expect([hidden(0), hidden(1)]).toEqual([false, true]);
  });

  it('with a large font puts the progress and the navigation inside the scrolling page (HARD-06)', async () => {
    (globalThis as { testFontScale?: number }).testFontScale = 2;
    try {
      await openReady();
      await settle();

      // One per page of the pager, only the one in view is read.
      expect(screen.getAllByRole('button', { name: 'Exercício seguinte', includeHiddenElements: true })).toHaveLength(3);
      expect(screen.getAllByRole('button', { name: 'Exercício seguinte' })).toHaveLength(1);
    } finally {
      (globalThis as { testFontScale?: number }).testFontScale = undefined;
    }
  });

  it('changes page without animation when the system asks to reduce motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const scroll = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
    await openReady();
    await settle();

    await fireEvent.press(screen.getByRole('button', { name: 'Exercício seguinte' }));

    expect(scroll).toHaveBeenLastCalledWith({ index: 1, animated: false });
    scroll.mockRestore();
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
  });

  it('TOG-16, NEXT-02: concluding an exercise queues it and goes to the next pending one', async () => {
    await openReady();
    await settle();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Marcar todas as séries', includeHiddenElements: true })[0]);
    await settle();

    await waitFor(() => expect(screen.getByText('1 feito')).toBeTruthy());
    expect(await screen.findByText('Exercício 2 de 3')).toBeTruthy();
    expect(await getOutboxItem(mockDb, '7', 10, 1)).toMatchObject({ status: 'pending' });
    expect(mockKick).toHaveBeenCalled();
  });

  it('NEXT-02: concluding the last exercise goes back to the first pending one', async () => {
    await openReady();
    await settle();
    await swipeTo(2);

    await fireEvent.press(screen.getAllByRole('button', { name: 'Marcar todas as séries', includeHiddenElements: true })[2]);
    await settle();

    expect(await getOutboxItem(mockDb, '7', 10, 3)).toMatchObject({ status: 'pending' });
    expect(await screen.findByText('Exercício 1 de 3')).toBeTruthy();
  });

  it('TOG-04: after unmarking, the day is read from the server again', async () => {
    const recorded = { actual_weight: '40', sets_completed: 3 };
    getDay.mockResolvedValue({ ...day, exercises: day.exercises.map((item, index) => ({ ...item, recorded: index === 0 ? recorded : null })) });
    await open();
    await screen.findByText('1 feito');
    getDay.mockClear();

    await fireEvent.press(screen.getByRole('button', { name: 'Desmarcar exercício' }));

    await waitFor(() => expect(getDay).toHaveBeenCalled());
  });

  it('leaving the screen closes the workout', async () => {
    await openReady();
    const { draftStore } = jest.requireActual('@/features/training/draft-store');
    await waitFor(() => expect(draftStore.getState().scheduleId).toBe(10));

    await act(async () => screen.unmount());

    expect(draftStore.getState().scheduleId).toBeNull();
  });
});

describe('VID-04: the video closes when the exercise changes or the screen is left', () => {
  const withVideos: DayExercises = {
    ...day,
    exercises: day.exercises.map((item) => ({ ...item, urls: [`https://youtu.be/${'abcdefghi'}0${item.id}`] })),
  };
  async function openWithVideo() {
    getDay.mockResolvedValue(withVideos);
    await open();
    await screen.findByText('Exercício 1 de 3');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })[0]);
    expect(screen.getAllByTestId('youtube-player')).toHaveLength(1);
  }

  it('opens the player for the exercise in view', async () => {
    await openWithVideo();

    expect(screen.getByTestId('youtube-player').props.player.videoId).toBe('abcdefghi01');
  });

  it('"Próximo" unmounts the player', async () => {
    await openWithVideo();

    await fireEvent.press(screen.getByRole('button', { name: 'Exercício seguinte' }));

    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
    expect(screen.queryByTestId('youtube-player')).toBeNull();
  });

  it('swiping to another exercise unmounts the player', async () => {
    await openWithVideo();

    await fireEvent(screen.getByTestId('exercise-pager'), 'momentumScrollEnd', {
      nativeEvent: { contentOffset: { x: Dimensions.get('window').width, y: 0 } },
    });

    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
    expect(screen.queryByTestId('youtube-player')).toBeNull();
  });

  it('coming back to the exercise does not bring the player back by itself', async () => {
    await openWithVideo();
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício seguinte' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Exercício anterior' }));

    expect(screen.queryByTestId('youtube-player')).toBeNull();
  });

  it('the video of the exercise in view stays open while it is the current one', async () => {
    await openWithVideo();
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício anterior' })); // already on the first: no change

    expect(screen.getAllByTestId('youtube-player')).toHaveLength(1);
  });

  it('losing focus without leaving the screen closes the player, and coming back does not reopen it', async () => {
    getDay.mockResolvedValue(withVideos);
    await open(`/training/${DATE}`, StackLayout);
    await screen.findByText('Exercício 1 de 3');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })[0]);
    const { player: fake } = screen.getByTestId('youtube-player').props;

    await act(async () => router.push('/nowhere' as never));

    expect(fake.destroy).toHaveBeenCalled();
    await act(async () => router.back());
    await screen.findByText('Exercício 1 de 3');
    expect(screen.queryByTestId('youtube-player')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Ver vídeo', includeHiddenElements: true })[0]).toBeTruthy();
  });

  it('leaving the screen unmounts the player', async () => {
    await openWithVideo();

    await act(async () => screen.unmount());

    expect(screen.queryByTestId('youtube-player')).toBeNull();
  });
});

describe('TRAIN-14: "Treino concluído"', () => {
  async function seedSaved() {
    for (const id of [1, 2, 3]) {
      await upsertDraft(mockDb, '7', {
        schedule_id: 10,
        exercise_id: id,
        workout_date: DATE,
        loads: '["40"]',
        checked: '[true,true,true]',
        concluded_version: 1,
        saved_version: 1,
        dirty: 0,
        updated_at: 1,
      });
    }
  }

  it('shows "Treino concluído" when every exercise is confirmed by the server', async () => {
    await seedSaved();
    getDay.mockResolvedValue(day);
    await open();

    expect(await screen.findByText('Treino concluído')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Exercício seguinte' })).toBeNull();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Treino concluído');
  });

  it('does not show it while one exercise is not saved', async () => {
    await seedSaved();
    await mockDb.run('DELETE FROM drafts WHERE exercise_id = 2');
    getDay.mockResolvedValue(day);
    await open();

    await screen.findByText('Exercício 1 de 3');
    expect(screen.queryByText('Treino concluído')).toBeNull();
  });

  it('UXS-13: "Corrigir cargas" goes back to the cards', async () => {
    await seedSaved();
    getDay.mockResolvedValue(day);
    await open();
    await screen.findByText('Treino concluído');

    await fireEvent.press(screen.getByRole('button', { name: 'Corrigir cargas' }));

    expect(screen.getByText('Exercício 1 de 3')).toBeTruthy();
    expect(screen.queryByText('Treino concluído')).toBeNull();
  });
});

describe('navigation-ux: the native bar of the workout', () => {
  const ready = pinned({
    status: 'ready',
    exercises: day.exercises,
    training: { scheduleId: 10, type: 'Treino A', date: DATE },
    progress: { done: 0, total: 3, text: '0 feitos' },
  });

  it('NAV-01, NAV-11, NAV-17: the bar shows the training type and the body keeps only the progress', async () => {
    useWorkout.mockReturnValue(ready);
    await open(`/training/${DATE}`, StackLayout);

    expect(shownTitles()).toEqual(['Treino A']);
    expect(screen.queryByText('Treino A')).toBeNull();
    expect(screen.getByText('0 feitos')).toBeTruthy();
    expect(screen.getByText('Exercício 1 de 3')).toBeTruthy();
  });

  it('NAV-23: the body leaves the top inset to the bar', async () => {
    useWorkout.mockReturnValue(ready);
    await open(`/training/${DATE}`, StackLayout);

    expect(safeAreaEdges()).toEqual([{ top: 'off', right: 'additive', bottom: 'additive', left: 'additive' }]);
  });

  it('NAV-16: the iOS back is labelled "Voltar"', async () => {
    useWorkout.mockReturnValue(ready);
    await open(`/training/${DATE}`, StackLayout);

    expect(shownHeaders()[0].backTitle).toBe('Voltar');
  });

  it.each([
    ['loading', null],
    ['error', 'Não foi possível carregar o treino.'],
    ['none', 'Nenhum treino agendado para este dia.'],
  ] as const)('NAV-12: %s shows "Treino" in the bar', async (status, message) => {
    useWorkout.mockReturnValue(pinned({ status, message }));
    await open(`/training/${DATE}`, StackLayout);

    expect(shownTitles()).toEqual(['Treino']);
  });

  it.each([
    ['error', true],
    ['none', false],
  ] as const)('NAV-19: %s has no "Voltar" in the body, only the one of the bar', async (status, retry) => {
    useWorkout.mockReturnValue(pinned({ status, message: 'Não foi possível carregar o treino.' }));
    await open(`/training/${DATE}`, StackLayout);

    expect(shownTitles()).toHaveLength(1); // the bar is there, so its "Voltar" is the only one
    expect(screen.getAllByRole('button', { name: 'Voltar' })).toHaveLength(1);
    expect(screen.queryAllByRole('button', { name: 'Tentar de novo', includeHiddenElements: true })).toHaveLength(retry ? 1 : 0);
  });

  it('NAV-19: "Treino concluído" keeps "Corrigir cargas" and has no "Voltar" in the body', async () => {
    useWorkout.mockReturnValue(
      pinned({ ...ready, concluded: true, allSaved: true, progress: { done: 3, total: 3, text: '3 feitos' } }),
    );
    await open(`/training/${DATE}`, StackLayout);

    expect(screen.getByText('Treino concluído')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Corrigir cargas' })).toBeTruthy();
    expect(shownTitles()).toHaveLength(1); // the bar is there, so its "Voltar" is the only one
    expect(screen.getAllByRole('button', { name: 'Voltar' })).toHaveLength(1);
  });

  it('NAV-07, NAV-22: opened without history, "Voltar" goes to "/" with no dialog and the drafts stay', async () => {
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 1,
      workout_date: DATE,
      loads: '["40"]',
      checked: '[true,false,false]',
      concluded_version: 0,
      saved_version: 0,
      dirty: 1,
      updated_at: 1,
    });
    getDay.mockResolvedValue(day);
    await open(`/training/${DATE}`, StackLayout);
    await screen.findByText('Exercício 1 de 3');
    const alert = jest.spyOn(Alert, 'alert');

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(alert).not.toHaveBeenCalled();
    expect(await mockDb.all('SELECT exercise_id FROM drafts')).toEqual([{ exercise_id: 1 }]);
  });
});

describe('partial-finish: the workout screen', () => {
  const can: DayExercises = { ...day, can_skip: true };
  const conclude = async (position: number) =>
    fireEvent.press(screen.getAllByRole('button', { name: 'Marcar todas as séries', includeHiddenElements: true })[position]);
  const pause = async (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
  const next = async () => fireEvent.press(screen.getByRole('button', { name: 'Exercício seguinte' }));
  const goToSummary = async () => {
    await next();
    await next();
    await next();
  };
  const swipeBack = async (index: number) =>
    fireEvent(screen.getByTestId('exercise-pager'), 'momentumScrollEnd', {
      nativeEvent: { contentOffset: { x: index * Dimensions.get('window').width, y: 0 } },
    });
  const queued = async (id: number) => JSON.parse((await getOutboxItem(mockDb, '7', 10, id))?.payload ?? 'null');

  async function openReady(response: DayExercises = can) {
    getDay.mockResolvedValue(response);
    await open();
    await screen.findByText('Exercício 1 de 3');
    await settle();
  }

  /** Presses a button of the last dialog. */
  async function answer(alert: jest.SpyInstance, label: string) {
    const buttons = alert.mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
    await act(async () => buttons.find((button) => button.text === label)?.onPress?.());
    await settle();
  }

  let alert: jest.SpyInstance;
  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => alert.mockRestore());

  it('NEXT-08, NEXT-04: waits before moving, shows no message or button, and only tells the screen reader', async () => {
    const spoken = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    await openReady();

    await conclude(0);
    await settle();
    expect(screen.getByText('Exercício 1 de 3')).toBeTruthy();

    await pause(500);
    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
    // "Marcar todas as séries" stays undoable on the next exercise (UXS-06).
    expect(screen.getByText('Exercício 1: todas as séries marcadas.')).toBeTruthy();
    expect(screen.queryByText(/concluído\. Próximo/, { includeHiddenElements: true })).toBeNull();
    expect(spoken).toHaveBeenCalledWith('Próximo: Exercício 2.', { queue: true });
    spoken.mockRestore();
  });

  it('NEXT-09: a move by hand during the wait wins', async () => {
    await openReady();

    await conclude(0);
    await next();
    await next();
    await pause(500);

    expect(screen.getByText('Exercício 3 de 3')).toBeTruthy();
  });

  it('NEXT-02: skips the one already concluded', async () => {
    await openReady();
    await next();
    await conclude(1);
    await pause(500);
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício anterior' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Exercício anterior' }));

    await conclude(0);
    await pause(500);

    expect(screen.getByText('Exercício 3 de 3')).toBeTruthy();
  });

  it('NEXT-05: going back and unmarking takes the conclusion back', async () => {
    await openReady();
    await conclude(0);
    await pause(500);

    await fireEvent.press(screen.getByRole('button', { name: 'Exercício anterior' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Desmarcar exercício' }));
    await settle();
    await pause(500);

    expect(screen.getByText('Exercício 1 de 3')).toBeTruthy();
    expect(screen.getByText('0 feitos')).toBeTruthy();
    expect(await getOutboxItem(mockDb, '7', 10, 1)).toBeNull();
  });

  it('PART-09, NEXT-03: the last one goes to the summary and nothing is written for it', async () => {
    await openReady();
    // A concluded card loses its button, so the first one left is always the next exercise.
    for (let step = 0; step < 3; step += 1) {
      await conclude(0);
      await pause(500);
    }

    expect(screen.getByRole('header', { name: 'Você fez os 3 exercícios' })).toBeTruthy();
    expect(await getOutboxItem(mockDb, '7', 10, 3)).toBeNull();
    expect(screen.queryByText('Treino concluído')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Concluir treino' }));
    await settle();
    expect(alert).not.toHaveBeenCalled();

    expect((await queued(3)).status).toBeUndefined();
    expect(await screen.findByText('Treino concluído')).toBeTruthy();
    expect(screen.queryByText(/como não feito/)).toBeNull();
  });

  it('PART-03, PART-06, PART-11, SKIP-03: ends with two pending, each with its record and reason', async () => {
    await openReady();
    await conclude(0);
    await pause(500);
    await next();
    await next();
    expect(screen.getByRole('header', { name: 'Você fez 1 de 3 exercícios' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: /^Exercício 3, não feito/ }));
    expect(screen.getByText('Exercício 3 de 3')).toBeTruthy();
    await next();

    await fireEvent.press(screen.getByRole('button', { name: 'Motivos diferentes por exercício' }));
    await fireEvent.press(screen.getAllByRole('checkbox', { name: 'Dor' })[0]);
    await fireEvent.press(screen.getByRole('button', { name: 'Encerrar com 2 pendentes' }));
    expect(await getOutboxItem(mockDb, '7', 10, 2)).toBeNull();
    await answer(alert, 'Encerrar treino');

    expect(await queued(2)).toMatchObject({ status: 'skipped', skip_reason: 'pain', sets_completed: 0 });
    expect(await queued(3)).toMatchObject({ status: 'skipped', skip_reason: null });
    expect(await screen.findByText('Treino concluído')).toBeTruthy();
    expect(screen.getByText('Você fez 1 de 3 exercícios. 2 ficaram como não feitos.')).toBeTruthy();
    expect(screen.getByText('Pendente de envio')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Corrigir cargas' }));
    await settle();
    expect(screen.getByText('1 feito')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Encerrar/, includeHiddenElements: true })).toBeNull();
  });

  it('SHOW-07: a concluded day opened again says how many were not done', async () => {
    const done = { actual_weight: '40', sets_completed: 3, status: 'done' };
    const left = { actual_weight: '', sets_completed: 0, status: 'skipped', skip_reason: null };
    getDay.mockResolvedValue({ ...can, exercises: day.exercises.map((item, index) => ({ ...item, recorded: index === 2 ? left : done })) });
    await open();

    expect(await screen.findByText('Treino concluído')).toBeTruthy();
    expect(screen.getByText('Você fez 2 de 3 exercícios. 1 ficou como não feito.')).toBeTruthy();
    expect(screen.queryByText('Pendente de envio')).toBeNull();
  });

  it('SHOW-06: with an older server the workout cannot be ended with pending exercises', async () => {
    await openReady(day);
    await goToSummary();

    expect(screen.getByText('Disponível depois da atualização do servidor.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Encerrar com 3 pendentes' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
    expect(screen.queryByRole('checkbox', { name: 'Dor' })).toBeNull();
  });

  it('UXS-10: a tap on a row of the summary opens that exercise', async () => {
    await openReady();
    await conclude(0);
    await pause(500);
    await next();
    await next();

    await fireEvent.press(screen.getByRole('button', { name: /^Exercício 2, não feito/ }));

    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
  });

  const swipeStarts = async () => fireEvent(screen.getByTestId('exercise-pager'), 'scrollBeginDrag');
  const concludeAll = async () => {
    for (let step = 0; step < 3; step += 1) {
      await conclude(0);
      await pause(500);
    }
  };

  it('NEXT-09: a swipe that starts during the wait cancels the move', async () => {
    await openReady();

    await conclude(0);
    await swipeStarts();
    await pause(500);

    expect(screen.getByText('Exercício 1 de 3')).toBeTruthy();
  });

  it('NEXT-08: it has not moved 400 ms after the conclusion', async () => {
    await openReady();

    await conclude(0);
    await pause(400);

    expect(screen.getByText('Exercício 1 de 3')).toBeTruthy();
    await pause(60);
    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
  });

  it('unmarking during the wait leaves the screen where it is', async () => {
    await openReady();

    await conclude(0);
    await settle();
    await fireEvent.press(screen.getByRole('button', { name: 'Desmarcar exercício' }));
    await settle();
    await pause(500);

    expect(screen.getByText('Exercício 1 de 3')).toBeTruthy();
  });

  it('NEXT-05, PART-09: unmarking the last one releases the held conclusion', async () => {
    await openReady();
    await concludeAll();

    await swipeBack(2);
    await fireEvent.press(screen.getByRole('button', { name: 'Desmarcar exercício' }));
    await settle();

    expect(screen.getByText('2 feitos')).toBeTruthy();
    expect(screen.queryByText('Falta confirmar no resumo do treino.', { includeHiddenElements: true })).toBeNull();
    expect(await getOutboxItem(mockDb, '7', 10, 3)).toBeNull();
  });

  it('a held load that became invalid takes the student back to its card', async () => {
    await openReady();
    await concludeAll();
    await swipeBack(2);
    await fireEvent.changeText(screen.getAllByLabelText('Carga (kg)', { includeHiddenElements: true })[2], 'abc');
    await settle();
    await next();

    await fireEvent.press(screen.getByRole('button', { name: 'Concluir treino' }));
    await settle();

    expect(screen.getByText('Exercício 3 de 3')).toBeTruthy();
    expect(screen.getByText('Corrija a carga de Exercício 3 antes de encerrar.')).toBeTruthy();
    expect(await getOutboxItem(mockDb, '7', 10, 3)).toBeNull();
  });

  it('a refused record blocks the end of the workout', async () => {
    await openReady();
    await conclude(0);
    await pause(500);
    const { draftStore } = jest.requireActual('@/features/training/draft-store');
    await act(async () =>
      draftStore.setState((state: { items: Record<number, object> }) => ({
        items: { ...state.items, 1: { ...state.items[1], outbox: 'attention' } },
      })),
    );
    await next();
    await next();

    expect(screen.getByText('Resolva antes o exercício que não pôde ser salvo.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Encerrar com 3 pendentes' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('PART-09: leaving and coming back keeps the last one done, so it is not ended as skipped', async () => {
    await openReady();
    await concludeAll();
    await act(async () => screen.unmount());

    await openReady();
    await goToSummary();

    expect(screen.getByRole('header', { name: 'Você fez os 3 exercícios' })).toBeTruthy();
  });
});

describe('UXS-01, UXS-06: the one button of the workout screen', () => {
  const pause = async (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
  const press = async (name: string) => {
    await fireEvent.press(screen.getByRole('button', { name }));
    await settle();
  };
  async function openReady() {
    getDay.mockResolvedValue({ ...day, can_skip: true });
    await open();
    await screen.findByText('Exercício 1 de 3');
    await settle();
  }

  it('UXS-01: series by series by the main button concludes and goes on, with no undo offered', async () => {
    await openReady();
    const sets = screen.getAllByRole('checkbox').length;

    for (let set = 1; set <= sets; set += 1) await press(`Concluir série ${set} de ${sets}`);
    await pause(500);

    expect(screen.getByText('Exercício 2 de 3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull();
    expect(await getOutboxItem(mockDb, '7', 10, 1)).not.toBeNull();
  });

  it('UXS-06: "Desfazer" removes the record, puts the ticks back and returns to the exercise', async () => {
    await openReady();
    await press('Concluir série 1 de 3');
    await press('Marcar todas as séries');
    await pause(500);

    await press('Desfazer');
    await pause(500);

    expect(screen.getByText('Exercício 1 de 3')).toBeTruthy();
    expect(screen.getByText('0 feitos')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Concluir série 2 de 3' })).toBeTruthy();
    expect(await getOutboxItem(mockDb, '7', 10, 1)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull();
  });

  it('UXS-06: the next action takes the undo away', async () => {
    await openReady();
    await press('Marcar todas as séries');
    await pause(500);
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeTruthy();

    await press('Exercício seguinte');

    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull();
  });
});

describe('UXS-03, UXS-09: the segments and "Encerrar"', () => {
  async function openReady() {
    getDay.mockResolvedValue({ ...day, can_skip: true });
    await open();
    await screen.findByText('Exercício 1 de 3');
    await settle();
  }

  it('UXS-03: a segment per exercise goes to it and says which is done', async () => {
    await openReady();

    await fireEvent.press(screen.getByRole('button', { name: 'Exercício 3: Exercício 3' }));
    expect(screen.getByText('Exercício 3 de 3')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Marcar todas as séries' }));
    await settle();

    expect(screen.getByRole('button', { name: 'Exercício 3: Exercício 3, feito' })).toBeTruthy();
    expect(screen.getByLabelText('1 de 3 exercícios feitos')).toBeTruthy();
  });

  it('UXS-09: a concluded workout offers no "Encerrar", not even while its loads are corrected', async () => {
    for (const id of [1, 2, 3]) {
      await upsertDraft(mockDb, '7', {
        schedule_id: 10,
        exercise_id: id,
        workout_date: DATE,
        loads: '["40"]',
        checked: '[true,true,true]',
        concluded_version: 1,
        saved_version: 1,
        dirty: 0,
        updated_at: 1,
      });
    }
    getDay.mockResolvedValue({ ...day, can_skip: true });
    await open(`/training/${DATE}`, StackLayout);
    await fireEvent.press(await screen.findByRole('button', { name: 'Corrigir cargas' }));

    expect(await screen.findByText('Exercício 1 de 3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Encerrar' })).toBeNull();
  });

  it('UXS-09: "Encerrar" goes to the summary and is gone there', async () => {
    getDay.mockResolvedValue({ ...day, can_skip: true });
    await open(`/training/${DATE}`, StackLayout);
    await screen.findByText('Exercício 1 de 3');
    await settle();

    await fireEvent.press(screen.getByRole('button', { name: 'Encerrar' }));

    expect(screen.getAllByText('Resumo do treino').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Encerrar' })).toBeNull();
  });
});
