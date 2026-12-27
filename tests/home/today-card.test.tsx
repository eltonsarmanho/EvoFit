import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { TodayCard } from '@/features/home/components/today-card';
import { useIsOnline } from '@/features/training/connectivity';
import { useCycleTrainings } from '@/features/training/queries';
import { useScheduleTraining } from '@/features/training/use-schedule';
import type { ReadStatus, TodayState } from '@/features/home/domain/today';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/training/queries', () => ({ useCycleTrainings: jest.fn() }));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: jest.fn(() => true) }));
jest.mock('@/features/training/use-schedule', () => ({
  ...jest.requireActual('@/features/training/use-schedule'),
  useScheduleTraining: jest.fn(),
}));
jest.mock('@/features/diary/use-training-line', () => ({ useTrainingLine: () => () => '2 exercícios' }));

const TODAY = '2026-12-09';
const NEXT = { date: '2026-12-11', name: 'Treino A' };
const push = jest.mocked(router.push);

function show(card: TodayState, status: ReadStatus = 'ready', next: typeof NEXT | null = null, onRetry = jest.fn()) {
  return render(<TodayCard status={status} card={card} today={TODAY} next={next} onRetry={onRetry} />);
}

const schedule = jest.fn();
const trainingB = { template_id: 6, name: 'Treino B', level: 1, frequency: null, exercise_count: 2, scheduled_count: 0 };
const free = { template_id: 99, name: 'Treino Livre', level: 0, frequency: null, exercise_count: 1, scheduled_count: 0, free: true };
const cycle = { cycle_id: 3, cycle_name: 'Ciclo 1', start_date: '2026-12-01', end_date: '2026-12-31', trainings: [trainingB, free] };
const cyclesAre = (data: unknown[] | undefined, over: Record<string, unknown> = {}) =>
  jest.mocked(useCycleTrainings).mockReturnValue({
    data: data ? { data, source: 'network' } : undefined,
    isError: false,
    refetch: jest.fn(),
    ...over,
  } as unknown as ReturnType<typeof useCycleTrainings>);

beforeEach(() => {
  push.mockClear();
  schedule.mockReset();
  schedule.mockResolvedValue({ ok: true });
  jest.mocked(useIsOnline).mockReturnValue(true);
  jest.mocked(useScheduleTraining).mockReturnValue({ schedule, isPending: false });
  cyclesAre([cycle]);
});

describe('HOME-02: scheduled', () => {
  it('shows "Treino de hoje", the name and "Começar treino", which opens training/<today>', async () => {
    await show({ kind: 'scheduled', name: 'Treino B', resume: false });

    expect(screen.getByRole('header', { name: 'Treino de hoje' })).toBeTruthy();
    expect(screen.getByText('Treino B')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Começar treino' }));

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/training/2026-12-09');
  });

  it('with an exercise already concluded on the device the button reads "Continuar treino" and opens the same route', async () => {
    await show({ kind: 'scheduled', name: 'Treino B', resume: true });

    expect(screen.queryByRole('button', { name: 'Começar treino' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar treino' }));

    expect(push).toHaveBeenCalledWith('/training/2026-12-09');
  });
});

describe('UXS-31: what the workout of today has', () => {
  const card = { kind: 'scheduled', name: 'Treino B', resume: false } as const;
  const withTraining = (training: unknown) =>
    render(<TodayCard status="ready" card={card} training={training as never} today={TODAY} next={null} onRetry={jest.fn()} />);

  it('lists the exercises by name', async () => {
    await withTraining({ ...trainingB, exercises: [{ exercise_name: 'Supino' }, { exercise_name: 'Remada' }] });

    expect(screen.getByText('2 exercícios: Supino, Remada')).toBeTruthy();
  });

  it('says only the count without the names, and what the free workout is', async () => {
    await withTraining(trainingB);
    expect(screen.getByText('2 exercícios')).toBeTruthy();
    await screen.unmount();

    await withTraining(free);
    expect(screen.getByText('Você escolhe as atividades')).toBeTruthy();
  });
});

describe('UXS-31: concluded', () => {
  it('shows "Concluído hoje", the name, "Compartilhar treino" and "Ver cargas e detalhes", with no execute button', async () => {
    await show({ kind: 'concluded', name: 'Treino B' });

    expect(screen.getByRole('header', { name: 'Concluído hoje' })).toBeTruthy();
    expect(screen.getByText('Treino B')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Começar|Continuar|Treinar/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Compartilhar treino' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ver cargas e detalhes' }));

    expect(push.mock.calls).toEqual([['/compartilhar/2026-12-09'], ['/diario/2026-12-09']]);
  });
});

describe('UXS-14: no workout today', () => {
  it('says so, tells the next one and offers "Treinar hoje"', async () => {
    await show({ kind: 'rest' }, 'ready', NEXT);

    expect(screen.getByRole('header', { name: 'Nenhum treino marcado para hoje' })).toBeTruthy();
    expect(screen.getByText('Próximo: sexta-feira, 11 de dezembro · Treino A')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Treinar hoje' })).toBeTruthy();
  });

  it('says nothing about a next one when there is none', async () => {
    await show({ kind: 'rest' }, 'ready', null);

    expect(screen.queryByText(/Próximo/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Treinar hoje' })).toBeTruthy();
  });
});

describe('UXS-15, UXS-16: "Treinar hoje"', () => {
  async function openSheet() {
    await show({ kind: 'rest' });
    await fireEvent.press(screen.getByRole('button', { name: 'Treinar hoje' }));
  }
  const choice = (name: string) => screen.getByRole('button', { name: `${name}, 2 exercícios` });

  it('opens over the screen with the trainings of the cycles that cover today, the free workout included', async () => {
    cyclesAre([cycle, { ...cycle, cycle_id: 4, start_date: '2026-12-20', trainings: [{ ...trainingB, name: 'Treino Z' }] }]);
    await openSheet();

    expect(screen.getByText('Qual treino você vai fazer?')).toBeTruthy();
    expect(screen.getByText('Toque para marcar hoje e começar.')).toBeTruthy();
    expect(choice('Treino B')).toBeTruthy();
    expect(choice('Treino Livre')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Treino Z/ })).toBeNull();
    expect(schedule).not.toHaveBeenCalled();
  });

  it('a tap schedules today and opens the execution only after the server confirms', async () => {
    let confirm!: (outcome: unknown) => void;
    schedule.mockReturnValue(new Promise((resolve) => (confirm = resolve)));
    await openSheet();

    await fireEvent.press(choice('Treino B'));

    expect(schedule).toHaveBeenCalledWith({ training_date: TODAY, template_id: 6, cycle_id: 3 });
    expect(push).not.toHaveBeenCalled();
    await act(async () => confirm({ ok: true }));
    expect(push).toHaveBeenCalledWith('/training/2026-12-09');
    expect(screen.queryByTestId('sheet')).toBeNull();
  });

  it('a refusal keeps the sheet open with the reason', async () => {
    schedule.mockResolvedValue({ ok: false, reason: 'error', code: 'unavailable', message: 'Este treino não está disponível nesta data.' });
    await openSheet();

    await fireEvent.press(choice('Treino B'));

    expect(screen.getByTestId('sheet')).toBeTruthy();
    expect(screen.getByText('Este treino não está disponível nesta data.')).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it('UXS-17: offline nothing can be tapped and it says why', async () => {
    jest.mocked(useIsOnline).mockReturnValue(false);
    await openSheet();

    expect(screen.getByText('Agendar precisa de internet.')).toBeTruthy();
    expect(choice('Treino B').props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('UXS-38: with no active cycle it says so, without the list', async () => {
    cyclesAre([]);
    await openSheet();

    expect(screen.getByText('Nenhum ciclo ativo neste dia.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Treino B/ })).toBeNull();
  });

  it('when the cycles could not be read it says so, with "Tentar de novo"', async () => {
    cyclesAre(undefined, { isError: true });
    await openSheet();

    expect(screen.getByText('Não foi possível carregar os treinos para agendar.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});

describe('HOME-05: loading and error never claim rest or conclusion', () => {
  it('loading shows an indicator and no day claim, no action', async () => {
    await show({ kind: 'unknown' }, 'loading', NEXT);

    expect(screen.getByLabelText('Carregando treino de hoje')).toBeTruthy();
    expect(screen.queryByText(/Nenhum treino marcado|Concluído|Próximo/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('error shows the message and "Tentar de novo", which retries, and no day claim', async () => {
    const onRetry = jest.fn();
    await show({ kind: 'unknown' }, 'error', NEXT, onRetry);

    expect(screen.getByText('Não foi possível carregar o treino de hoje.')).toBeTruthy();
    expect(screen.queryByText(/Nenhum treino marcado|Concluído|Próximo/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Treinar hoje' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });
});

describe('HOME-06: scheduled without a conclusion claim', () => {
  it('a scheduled card (conclusion unknown) offers the execution and never says concluded', async () => {
    await show({ kind: 'scheduled', name: 'Treino B', resume: false });

    expect(screen.queryByText(/concluído/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Começar treino' })).toBeTruthy();
  });
});
