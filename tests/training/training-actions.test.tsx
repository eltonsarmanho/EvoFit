import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { useHome } from '@/features/home/use-home';
import { useIsOnline } from '@/features/training/connectivity';
import { TrainingActions } from '@/features/training/components/training-actions';
import { useCycleTrainings } from '@/features/training/queries';
import { useScheduleTraining } from '@/features/training/use-schedule';
import { useUnscheduleTraining } from '@/features/training/use-unschedule';
import type { TodayState } from '@/features/home/domain/today';
import type { Cycle, CycleTraining } from '@/services/endpoints/diary';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/home/use-home', () => ({ useHome: jest.fn() }));
jest.mock('@/features/training/queries', () => ({ useCycleTrainings: jest.fn() }));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: jest.fn(() => true) }));
jest.mock('@/features/training/use-schedule', () => ({
  ...jest.requireActual('@/features/training/use-schedule'),
  useScheduleTraining: jest.fn(),
}));
jest.mock('@/features/training/use-unschedule', () => ({ useUnscheduleTraining: jest.fn() }));

const TODAY = '2026-12-04';
const schedule = jest.fn();
const unschedule = jest.fn();

const training: CycleTraining = {
  template_id: 5,
  name: 'Treino A',
  level: 1,
  frequency: null,
  exercise_count: 3,
  scheduled_count: 0,
  scheduled_dates: [],
};
const cycle = (over: Partial<Cycle> = {}, trainings: CycleTraining[] = [training]): Cycle => ({
  cycle_id: 3,
  cycle_name: 'Ciclo 1',
  start_date: '2026-12-01',
  end_date: '2026-12-31',
  trainings,
  ...over,
});

async function open(todayCard: TodayState, over: Partial<Cycle> = {}, mine: CycleTraining = training, source = 'network') {
  const data = cycle(over, [mine]);
  jest.mocked(useHome).mockReturnValue({ today: TODAY, todayCard } as unknown as ReturnType<typeof useHome>);
  jest.mocked(useCycleTrainings).mockReturnValue({ data: { data: [data], source }, isError: false, refetch: jest.fn() } as unknown as ReturnType<
    typeof useCycleTrainings
  >);
  await render(<TrainingActions cycle={data} training={mine} />);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useIsOnline).mockReturnValue(true);
  schedule.mockResolvedValue({ ok: true });
  unschedule.mockResolvedValue({ ok: true });
  jest.mocked(useScheduleTraining).mockReturnValue({ schedule, isPending: false });
  jest.mocked(useUnscheduleTraining).mockReturnValue({ unschedule, pendingDate: null });
});

describe('UXS-23: today, from the detail of a training', () => {
  it('a free day: "Treinar hoje" schedules today and opens the execution after the server confirms', async () => {
    await open({ kind: 'rest' });

    await fireEvent.press(screen.getByRole('button', { name: 'Treinar hoje' }));

    expect(schedule).toHaveBeenCalledWith({ training_date: TODAY, template_id: 5, cycle_id: 3 });
    expect(router.push).toHaveBeenCalledWith('/training/2026-12-04');
  });

  it('a refusal says why and opens nothing', async () => {
    schedule.mockResolvedValue({ ok: false, reason: 'error', code: 'conflict', message: 'Já há um treino nesta data. Veja o dia no Diário.' });
    await open({ kind: 'rest' });

    await fireEvent.press(screen.getByRole('button', { name: 'Treinar hoje' }));

    expect(screen.getByText('Já há um treino nesta data. Veja o dia no Diário.')).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('it is the training of today: "Começar treino", or "Continuar treino" once started, without scheduling', async () => {
    const mine = { ...training, scheduled_dates: [{ date: TODAY, has_executions: false, completed: false }] };
    await open({ kind: 'scheduled', name: 'Treino A', resume: false }, {}, mine);

    await fireEvent.press(screen.getByRole('button', { name: 'Começar treino' }));

    expect(router.push).toHaveBeenCalledWith('/training/2026-12-04');
    expect(schedule).not.toHaveBeenCalled();
    await screen.unmount();
    await open({ kind: 'scheduled', name: 'Treino A', resume: true }, {}, mine);
    expect(screen.getByRole('button', { name: 'Continuar treino' })).toBeTruthy();
  });

  it('another training is scheduled today: says which one', async () => {
    await open({ kind: 'scheduled', name: 'Treino B', resume: false });

    expect(screen.getByText('Hoje já tem Treino B.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Treinar hoje' })).toBeNull();
  });

  it('already trained today: says so', async () => {
    await open({ kind: 'concluded', name: 'Treino A' });

    expect(screen.getByText('Você já treinou hoje.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /hoje|Começar/ })).toBeNull();
  });

  it('a cycle that does not cover today offers nothing about today, and unknown says nothing', async () => {
    await open({ kind: 'rest' }, { start_date: '2026-12-10' });
    expect(screen.queryByRole('button', { name: 'Treinar hoje' })).toBeNull();
    await screen.unmount();

    await open({ kind: 'unknown' });
    expect(screen.queryByRole('button', { name: 'Treinar hoje' })).toBeNull();
    expect(screen.queryByText(/já treinou|já tem/)).toBeNull();
  });
});

describe('UXS-24: another day', () => {
  const days = () => screen.getAllByRole('button').filter((node) => /dezembro/.test(node.props.accessibilityLabel ?? ''));

  it('lists up to 7 next free days of the cycle, without the taken ones', async () => {
    const mine = { ...training, scheduled_dates: [{ date: '2026-12-06', has_executions: false, completed: false }] };
    await open({ kind: 'rest' }, {}, mine);

    await fireEvent.press(screen.getByRole('button', { name: 'Agendar para outro dia' }));

    expect(days().map((node) => node.props.accessibilityLabel)).toEqual(
      [5, 7, 8, 9, 10, 11, 12].map((day) => expect.stringContaining(`, ${day} de dezembro`)),
    );
  });

  it('stops at the end of the cycle', async () => {
    await open({ kind: 'rest' }, { end_date: '2026-12-06' });

    await fireEvent.press(screen.getByRole('button', { name: 'Agendar para outro dia' }));

    expect(days()).toHaveLength(2);
  });

  it('one tap schedules that day, closes and offers "Desfazer"', async () => {
    await open({ kind: 'rest' });
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar para outro dia' }));

    await fireEvent.press(days()[0]);

    expect(schedule).toHaveBeenCalledWith({ training_date: '2026-12-05', template_id: 5, cycle_id: 3 });
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(screen.getByText('Treino A: 05/12.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer' }));
    expect(unschedule).toHaveBeenCalledWith('2026-12-05');
  });

  it('a refusal keeps the sheet with the reason', async () => {
    schedule.mockResolvedValue({ ok: false, reason: 'error', code: 'generic', message: 'Não foi possível agendar o treino. Tente de novo.' });
    await open({ kind: 'rest' });
    await fireEvent.press(screen.getByRole('button', { name: 'Agendar para outro dia' }));

    await fireEvent.press(days()[0]);

    expect(screen.getByTestId('sheet')).toBeTruthy();
    expect(screen.getByText('Não foi possível agendar o treino. Tente de novo.')).toBeTruthy();
  });

  it('a cycle that ended offers no other day', async () => {
    await open({ kind: 'rest' }, { end_date: '2026-12-04' });

    expect(screen.queryByRole('button', { name: 'Agendar para outro dia' })).toBeNull();
  });
});

describe('UXS-17: nothing schedules without the server', () => {
  it('offline: disabled and says why', async () => {
    jest.mocked(useIsOnline).mockReturnValue(false);
    await open({ kind: 'rest' });

    expect(screen.getByText('Agendar precisa de internet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Treinar hoje' }).props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByRole('button', { name: 'Agendar para outro dia' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('a stored copy of the list: disabled, with "Tentar de novo"', async () => {
    await open({ kind: 'rest' }, {}, training, 'cache');

    expect(screen.getByText('A lista de treinos está desatualizada. Atualize para agendar.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Treinar hoje' }).props.accessibilityState).toMatchObject({ disabled: true });
  });
});
