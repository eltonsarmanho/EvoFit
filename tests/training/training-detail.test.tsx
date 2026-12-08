import fs from 'fs';
import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Alert, type AlertButton } from 'react-native';

import { TrainingDetail } from '@/features/training/components/training-detail';
import { isOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import { scheduleTraining, unscheduleTraining, type Cycle, type CycleTraining } from '@/services/endpoints/diary';

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => ({}) }));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn() }));
jest.mock('@/features/auth/session', () => ({ sessionManager: { getCurrent: () => null } }));
jest.mock('@/services/endpoints/diary', () => ({
  ...jest.requireActual('@/services/endpoints/diary'),
  scheduleTraining: jest.fn(),
  unscheduleTraining: jest.fn(),
  getCycleTrainings: jest.fn(() => Promise.resolve([])),
  getAvailableTrainings: jest.fn(),
}));

let mockConcluded = new Set<string>();
jest.mock('@/features/training/use-local-concluded-dates', () => ({
  ...jest.requireActual('@/features/training/use-local-concluded-dates'),
  useLocalConcludedDates: () => mockConcluded,
  // One exercise concluded here: the date has records but is not concluded.
  useLocalConcludedCounts: () => new Map([...mockConcluded].map((date) => [date, 1])),
}));

const schedule = jest.mocked(scheduleTraining);
const unschedule = jest.mocked(unscheduleTraining);
const online = jest.mocked(isOnline);

const training: CycleTraining = { template_id: 5, name: 'Treino A', level: 2, frequency: '3x por semana', exercise_count: 8, scheduled_count: 2 };
const cycle: Cycle = { cycle_id: 3, cycle_name: 'Ciclo Força', start_date: '2026-12-01', end_date: '2026-12-31', trainings: [training] };

const onExecute = jest.fn();
const onOpenTraining = jest.fn();
let others: CycleTraining[] = [];
let client: QueryClient;

function renderDetail(t: CycleTraining = training) {
  return render(
    <QueryClientProvider client={client}>
      <TrainingDetail cycle={cycle} training={t} cycles={[{ ...cycle, trainings: [t, ...others] }]} onOpenTraining={onOpenTraining} onExecute={onExecute} />
    </QueryClientProvider>,
  );
}

const agendar = () => screen.getByRole('button', { name: 'Agendar' });
const isDisabled = (node: { props: { accessibilityState?: { disabled?: boolean } } }) => node.props.accessibilityState?.disabled === true;

beforeEach(() => {
  // Local noon: the local calendar date is 2026-12-04 in any time zone.
  jest.useFakeTimers({ now: new Date(2026, 11, 4, 12, 0, 0), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.clearAllMocks();
  online.mockReturnValue(true);
  mockConcluded = new Set();
  others = [];
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => jest.useRealTimers());

describe('TRAIN-53: training metadata', () => {
  it('shows level, frequency, exercise count, times scheduled and the cycle period; the name is the bar title', async () => {
    await renderDetail();

    expect(screen.queryByText('Treino A')).toBeNull(); // NAV-18: the route shows it in the native bar
    expect(screen.getByText('Nível 2')).toBeTruthy();
    expect(screen.getByText('3x por semana')).toBeTruthy();
    expect(screen.getByText('8 exercícios')).toBeTruthy();
    expect(screen.getByText('Agendado 2 vezes')).toBeTruthy();
    expect(screen.getByText('Ciclo Ciclo Força: 01/12/2026 a 31/12/2026')).toBeTruthy();
  });

  it('omits the frequency when null and uses the singular forms', async () => {
    await renderDetail({ ...training, frequency: null, exercise_count: 1, scheduled_count: 1 });

    expect(screen.queryByText('null')).toBeNull();
    expect(screen.queryByText('3x por semana')).toBeNull();
    expect(screen.getByText('1 exercício')).toBeTruthy();
    expect(screen.getByText('Agendado 1 vez')).toBeTruthy();
  });

  it('shows "Agendado 0 vezes" for a training never scheduled', async () => {
    await renderDetail({ ...training, scheduled_count: 0 });

    expect(screen.getByText('Agendado 0 vezes')).toBeTruthy();
  });
});

describe('TRAIN-58: choosing the day and confirming', () => {
  it('"Agendar" stays disabled until a day is chosen', async () => {
    await renderDetail();

    expect(isDisabled(agendar())).toBe(true);
    await fireEvent.press(screen.getByLabelText('Hoje'));
    expect(isDisabled(agendar())).toBe(false);
  });

  it('confirming sends the chosen day with the template and cycle of the training', async () => {
    schedule.mockResolvedValue({ schedule_id: 1, training_date: '2026-12-05' });
    await renderDetail();

    await fireEvent.press(screen.getByLabelText('Sáb 05/12'));
    await fireEvent.press(agendar());

    expect(schedule).toHaveBeenCalledTimes(1);
    expect(schedule).toHaveBeenCalledWith({ training_date: '2026-12-05', template_id: 5, cycle_id: 3 });
  });
});

describe('TRAIN-59, TRAIN-60, TRAIN-61: failure messages', () => {
  async function confirmToday() {
    await renderDetail();
    await fireEvent.press(screen.getByLabelText('Hoje'));
    await fireEvent.press(agendar());
  }

  it('TRAIN-59: offline shows "Agendar precisa de internet." and sends nothing', async () => {
    online.mockReturnValue(false);
    await confirmToday();

    expect(await screen.findByText('Agendar precisa de internet.')).toBeTruthy();
    expect(schedule).not.toHaveBeenCalled();
  });

  it('ONE-06: a 409 shows "Já há um treino nesta data. Veja o dia no Diário."', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 409 }));
    await confirmToday();

    expect(await screen.findByText('Já há um treino nesta data. Veja o dia no Diário.')).toBeTruthy();
    expect(screen.queryByText('Treino agendado.')).toBeNull();
  });

  it('TRAIN-61: a 400 shows "Este treino não está disponível nesta data."', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await confirmToday();

    expect(await screen.findByText('Este treino não está disponível nesta data.')).toBeTruthy();
    expect(screen.queryByText('Treino agendado.')).toBeNull();
  });

  it('choosing another day clears the message', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 400 }));
    await confirmToday();
    await screen.findByText('Este treino não está disponível nesta data.');

    await fireEvent.press(screen.getByLabelText('Sáb 05/12'));

    expect(screen.queryByText('Este treino não está disponível nesta data.')).toBeNull();
  });
});

describe('TRAIN-62: success offers "Executar agora"', () => {
  it('shows "Treino agendado." and "Executar agora", which opens the scheduled day', async () => {
    schedule.mockResolvedValue({ schedule_id: 1, training_date: '2026-12-05' });
    await renderDetail();
    await fireEvent.press(screen.getByLabelText('Sáb 05/12'));
    await fireEvent.press(agendar());

    expect(await screen.findByText('Treino agendado.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Executar agora' }));

    expect(onExecute).toHaveBeenCalledTimes(1);
    expect(onExecute).toHaveBeenCalledWith('2026-12-05');
  });

  it('does not offer "Executar agora" before scheduling', async () => {
    await renderDetail();

    expect(screen.queryByRole('button', { name: 'Executar agora' })).toBeNull();
  });
});

describe('TRAIN-63: one request at a time', () => {
  it('"Agendar" is disabled while the request is pending and a second tap sends nothing', async () => {
    let resolve!: (value: { schedule_id: number; training_date: string }) => void;
    schedule.mockReturnValue(new Promise((r) => (resolve = r)));
    await renderDetail();
    await fireEvent.press(screen.getByLabelText('Hoje'));

    await fireEvent.press(agendar());
    expect(isDisabled(agendar())).toBe(true);
    await fireEvent.press(agendar());
    expect(schedule).toHaveBeenCalledTimes(1);

    await act(async () => resolve({ schedule_id: 1, training_date: '2026-12-04' }));
    expect(await screen.findByText('Treino agendado.')).toBeTruthy();
    expect(isDisabled(agendar())).toBe(false);
  });
});

describe('UNSCH-03..14: removing a schedule', () => {
  const withDates: CycleTraining = {
    ...training,
    scheduled_dates: [
      { date: '2026-12-07', has_executions: false, completed: false },
      { date: '2026-12-09', has_executions: true, completed: true },
    ],
  };
  const removeButton = () => screen.getByRole('button', { name: 'Remover agendamento de 07/12/2026' });
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => alertSpy.mockRestore());

  function alertButtons(): AlertButton[] {
    return alertSpy.mock.calls[0][2] as AlertButton[];
  }
  async function confirmRemoval() {
    await fireEvent.press(removeButton());
    const remove = alertButtons().find((button) => button.text === 'Remover');
    await act(async () => {
      remove?.onPress?.();
    });
  }

  it('UNSCH-03, UNSCH-04, UNSCH-05: lists the dates, with the button only on the date without loads', async () => {
    await renderDetail(withDates);

    expect(screen.getByText('Agendado para 07/12/2026')).toBeTruthy();
    expect(screen.getByText('Agendado para 09/12/2026')).toBeTruthy();
    expect(removeButton()).toBeTruthy();
    expect(screen.getAllByText('Treino concluído')).toHaveLength(1);
  });

  it('DIARY-40: a date with only part of its exercises is not called concluded', async () => {
    await renderDetail({ ...withDates, scheduled_dates: [{ date: '2026-12-07', has_executions: true, completed: false }] });

    expect(screen.getByText('Treino iniciado. Não pode ser removido.')).toBeTruthy();
    expect(screen.queryByText('Treino concluído')).toBeNull();
  });

  it('UNSCH-05: a date concluded on the device has no button', async () => {
    mockConcluded = new Set(['2026-12-07']);
    await renderDetail(withDates);

    expect(screen.queryByRole('button', { name: 'Remover agendamento de 07/12/2026' })).toBeNull();
  });

  it('UNSCH-14: without scheduled_dates the list and the button are hidden and the rest stays', async () => {
    await renderDetail();

    expect(screen.queryByText(/Agendado para/)).toBeNull();
    expect(screen.queryByText('Remover agendamento')).toBeNull();
    expect(screen.getByText('Nível 2')).toBeTruthy();
    expect(agendar()).toBeTruthy();
  });

  it('UNSCH-06: tapping the button asks for confirmation; "Cancelar" does not call anything', async () => {
    await renderDetail(withDates);

    await fireEvent.press(removeButton());

    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe('Remover agendamento?');
    expect(alertSpy.mock.calls[0][1]).toBe('O treino de 07/12/2026 deixa de estar agendado.');
    expect(alertButtons().map((button) => button.text)).toEqual(['Cancelar', 'Remover']);
    expect(unschedule).not.toHaveBeenCalled();
    await act(async () => {
      alertButtons()[0].onPress?.();
    });
    expect(unschedule).not.toHaveBeenCalled();
  });

  it('UNSCH-07, UNSCH-08: confirming calls the endpoint once with the date and shows "Agendamento removido."', async () => {
    unschedule.mockResolvedValue(undefined);
    await renderDetail(withDates);

    await confirmRemoval();

    expect(unschedule).toHaveBeenCalledTimes(1);
    expect(unschedule).toHaveBeenCalledWith('2026-12-07');
    expect(await screen.findByText('Agendamento removido.')).toBeTruthy();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Agendamento removido.');
  });

  it.each([
    ['UNSCH-09', undefined, 'Remover precisa de internet.'],
    ['UNSCH-10', new AppApiError('http', { status: 409 }), 'Este treino já tem cargas registradas e não pode ser desagendado.'],
    ['UNSCH-11', new AppApiError('http', { status: 404 }), 'Este dia já não tem treino agendado.'],
    ['UNSCH-12', new AppApiError('network'), 'Não foi possível remover o agendamento. Tente de novo.'],
  ])('%s: shows the message of the hook', async (_id, error, message) => {
    if (_id === 'UNSCH-09') online.mockReturnValue(false);
    else unschedule.mockRejectedValue(error);
    await renderDetail(withDates);

    await confirmRemoval();

    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByText('Agendamento removido.')).toBeNull();
  });

  it('UNSCH-13: the button of the date is disabled while the removal runs and a second confirmation calls nothing', async () => {
    let resolve!: () => void;
    unschedule.mockReturnValue(new Promise<void>((r) => (resolve = r)));
    await renderDetail(withDates);

    await confirmRemoval();
    expect(removeButton().props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(removeButton());
    expect(alertSpy).toHaveBeenCalledTimes(1);

    await act(async () => resolve());
    expect(await screen.findByText('Agendamento removido.')).toBeTruthy();
    expect(unschedule).toHaveBeenCalledTimes(1);
    expect(removeButton().props.accessibilityState).toMatchObject({ disabled: false });
  });
});

describe('theme tokens', () => {
  it('no literal color in the component file', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/training-detail.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});

describe('ONE-02 to ONE-05: a date holds one training', () => {
  const entry = (date: string, hasExecutions = false) => ({ date, has_executions: hasExecutions, completed: false });
  const holder = (hasExecutions = false): CycleTraining => ({
    ...training,
    template_id: 6,
    name: 'Treino B',
    scheduled_dates: [entry('2026-12-09', hasExecutions)],
  });
  const taken = () => screen.getByRole('radio', { name: 'Qua 09/12, ocupado: Treino B' });

  it('ONE-02: marks the taken date with the training and the others as free', async () => {
    others = [holder()];
    await renderDetail();

    expect(taken()).toBeTruthy();
    expect(screen.getByText('● Treino B')).toBeTruthy();
    expect(screen.getAllByText('livre').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Já há um treino/)).toBeNull();
  });

  it('ONE-03: choosing it explains, offers the other training and blocks "Agendar"', async () => {
    others = [holder()];
    await renderDetail();

    await fireEvent.press(taken());

    expect(screen.getByText('Já há um treino em 09/12: Treino B.')).toBeTruthy();
    expect(screen.getByText('Para agendar aqui, remova antes esse agendamento.')).toBeTruthy();
    expect(isDisabled(agendar())).toBe(true);
    await fireEvent.press(agendar());
    expect(schedule).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver Treino B' }));
    expect(onOpenTraining).toHaveBeenCalledWith(3, 6);
  });

  it('a free date leaves "Agendar" on', async () => {
    others = [holder()];
    await renderDetail();

    await fireEvent.press(screen.getByRole('radio', { name: 'Qui 10/12' }));

    expect(isDisabled(agendar())).toBe(false);
  });

  it('ONE-04: a training with records cannot be removed', async () => {
    others = [holder(true)];
    await renderDetail();

    await fireEvent.press(taken());

    expect(screen.getByText('Ele já tem registros e não pode ser removido.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver Treino B' })).toBeNull();
  });

  it('ONE-04: records only on this device count too', async () => {
    mockConcluded = new Set(['2026-12-09']);
    others = [holder()];
    await renderDetail();

    await fireEvent.press(taken());

    expect(screen.getByText('Ele já tem registros e não pode ser removido.')).toBeTruthy();
  });

  it('ONE-05: the same training says it is already scheduled', async () => {
    await renderDetail({ ...training, scheduled_dates: [entry('2026-12-09')] });

    await fireEvent.press(screen.getByRole('radio', { name: 'Qua 09/12, ocupado: Treino A' }));

    expect(screen.getByText('Este treino já está agendado em 09/12.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver Treino A' })).toBeNull();
    expect(isDisabled(agendar())).toBe(true);
  });
});

describe('ONE-05, ONE-06: what is said after asking', () => {
  const day = '2026-12-09';
  const mine: CycleTraining = { ...training, scheduled_dates: [{ date: day, has_executions: false, completed: false }] };
  const other: CycleTraining = { ...mine, template_id: 6, name: 'Treino B' };
  const free: CycleTraining = { ...training, scheduled_dates: [] };
  const view = (own: CycleTraining, ...rest: CycleTraining[]) => (
    <QueryClientProvider client={client}>
      <TrainingDetail cycle={cycle} training={own} cycles={[{ ...cycle, trainings: [own, ...rest] }]} onOpenTraining={onOpenTraining} onExecute={onExecute} />
    </QueryClientProvider>
  );
  const choose = () => fireEvent.press(screen.getByRole('radio', { name: /^Qua 09\/12/ }));

  it('the date being scheduled never says it was already scheduled, before or after the answer', async () => {
    let release = () => {};
    schedule.mockImplementation(
      () => new Promise((resolve) => (release = () => resolve({ schedule_id: 1, training_date: day }))),
    );
    const { rerender } = await render(view(free));
    await choose();
    await fireEvent.press(agendar());

    await rerender(view(mine));
    expect(screen.queryByText(/já está agendado/)).toBeNull();
    await choose(); // a tap on the date while sending changes nothing
    await act(async () => release());

    expect(await screen.findByText('Treino agendado.')).toBeTruthy();
    expect(screen.queryByText(/já está agendado/)).toBeNull();
  });

  it('after a refusal the panel takes its place, and a freed date shows neither', async () => {
    schedule.mockRejectedValue(new AppApiError('http', { status: 409 }));
    const { rerender } = await render(view(free));
    await choose();
    await fireEvent.press(agendar());
    expect(await screen.findByText('Já há um treino nesta data. Veja o dia no Diário.')).toBeTruthy();

    await rerender(view(free, other));
    expect(screen.getByText('Já há um treino em 09/12: Treino B.')).toBeTruthy();
    expect(screen.queryByText(/Veja o dia no Diário/)).toBeNull();

    await rerender(view(free, { ...other, scheduled_dates: [] }));
    expect(screen.queryByText(/Veja o dia no Diário/)).toBeNull();
    expect(screen.queryByText(/Já há um treino/)).toBeNull();
    expect(screen.getByRole('radio', { name: 'Qua 09/12' })).toBeTruthy();
    expect(isDisabled(agendar())).toBe(false);
  });

  it('an older server that says nothing about dates calls none free', async () => {
    await render(view(training));

    expect(screen.queryByText('livre')).toBeNull();
  });
});

describe('FREE-01, FREE-02: the detail of the free workout', () => {
  it('has no level and no exercise count, and offers the same scheduling', async () => {
    const free: CycleTraining = { template_id: 99, name: 'Treino Livre', level: 0, frequency: null, exercise_count: 1, scheduled_count: 0, free: true, scheduled_dates: [] };
    await render(
      <QueryClientProvider client={client}>
        <TrainingDetail cycle={cycle} training={free} cycles={[{ ...cycle, trainings: [free] }]} onOpenTraining={onOpenTraining} onExecute={onExecute} />
      </QueryClientProvider>,
    );

    expect(screen.getByText('Você escolhe as atividades')).toBeTruthy();
    expect(screen.queryByText(/Nível|exercício/)).toBeNull();
    expect(agendar()).toBeTruthy();
  });
});
