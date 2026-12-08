import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { CycleList } from '@/features/training/components/cycle-list';
import * as queries from '@/features/training/queries';
import type { AvailableTrainings, CycleTrainings } from '@/services/endpoints/diary';

jest.mock('@/features/training/queries', () => ({
  useCycleTrainings: jest.fn(),
  useAvailableTrainings: jest.fn(),
}));

const useCycles = jest.mocked(queries.useCycleTrainings);
const useAvailable = jest.mocked(queries.useAvailableTrainings);

// Local noon, so the local calendar date is 2026-12-04 in any time zone.
const NOW = new Date(2026, 11, 4, 12, 0, 0).getTime();

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [
      { template_id: 5, name: 'Treino A', level: 2, frequency: '3x por semana', exercise_count: 8, scheduled_count: 2 },
      { template_id: 6, name: 'Treino B', level: 1, frequency: null, exercise_count: 6, scheduled_count: 0 },
    ],
  },
  {
    cycle_id: 4,
    cycle_name: 'Ciclo Resistência',
    start_date: '2026-12-01',
    end_date: '2026-12-20',
    trainings: [{ template_id: 5, name: 'Treino A', level: 3, frequency: null, exercise_count: 5, scheduled_count: 1 }],
  },
];

const refetch = jest.fn();

type Cycles = ReturnType<typeof queries.useCycleTrainings>;
function cyclesState(overrides: Record<string, unknown>): Cycles {
  return { data: undefined, isPending: false, isError: false, refetch, ...overrides } as unknown as Cycles;
}
function ok(data: CycleTrainings, source: 'network' | 'cache' = 'network', fetchedAt = NOW) {
  return cyclesState({ data: { status: data.length === 0 ? 'empty' : 'ok', data, source, fetchedAt } });
}
function available(scheduledTemplate: number | null, scheduledCycle: number | null) {
  const data: AvailableTrainings = { date: '2026-12-04', templates: [], scheduled_template_id: scheduledTemplate, scheduled_cycle_id: scheduledCycle };
  useAvailable.mockReturnValue({ data: { data, source: 'network', fetchedAt: NOW } } as unknown as ReturnType<typeof queries.useAvailableTrainings>);
}

const onSelect = jest.fn();
const onExecute = jest.fn();
const renderList = () => render(<CycleList onSelect={onSelect} onExecute={onExecute} />);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.clearAllMocks();
  available(null, null);
});
afterEach(() => jest.useRealTimers());

describe('TRAIN-52: cycles and their trainings', () => {
  it('shows each cycle with its trainings: name, level and frequency', async () => {
    useCycles.mockReturnValue(ok(cycles));
    await renderList();

    expect(screen.getByText('Ciclo Força')).toBeTruthy();
    expect(screen.getByText('Ciclo Resistência')).toBeTruthy();
    expect(screen.getAllByText('Treino A')).toHaveLength(2);
    expect(screen.getByText('Treino B')).toBeTruthy();
    expect(screen.getByText('Nível 2')).toBeTruthy();
    expect(screen.getByText('Nível 1')).toBeTruthy();
    expect(screen.getByText('Nível 3')).toBeTruthy();
    expect(screen.getByText('3x por semana')).toBeTruthy();
    expect(screen.queryByText('null')).toBeNull();
  });

  it('tapping a training reports its cycle id and template id', async () => {
    useCycles.mockReturnValue(ok(cycles));
    await renderList();

    await fireEvent.press(screen.getByText('Treino B'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(3, 6);
  });

  it('shows a loading indicator while the first read is pending', async () => {
    useCycles.mockReturnValue(cyclesState({ isPending: true }));
    await renderList();

    expect(screen.getByLabelText('Carregando treinos')).toBeTruthy();
  });
});

describe('TRAIN-54: no active cycle', () => {
  it('shows "Nenhum ciclo ativo. Fale com seu treinador."', async () => {
    useCycles.mockReturnValue(ok([]));
    await renderList();

    expect(screen.getByText('Nenhum ciclo ativo. Fale com seu treinador.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });
});

describe('TRAIN-55: stored list after a failed load', () => {
  it('shows the list, the "Atualizado há <tempo>" badge and "Tentar de novo", which refetches', async () => {
    useCycles.mockReturnValue(ok(cycles, 'cache', NOW - 5 * 60_000));
    await renderList();

    expect(screen.getByText('Treino B')).toBeTruthy();
    expect(screen.getByText('Atualizado há 5 min')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('a fresh network read shows neither the badge nor the retry button', async () => {
    useCycles.mockReturnValue(ok(cycles, 'network'));
    await renderList();

    expect(screen.queryByText(/Atualizado há/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });
});

describe('TRAIN-56: failed load with nothing stored', () => {
  it('shows "Não foi possível carregar os treinos." and "Tentar de novo", which refetches', async () => {
    useCycles.mockReturnValue(cyclesState({ isError: true }));
    await renderList();

    expect(screen.getByText('Não foi possível carregar os treinos.')).toBeTruthy();
    expect(screen.queryByText(/Atualizado há/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe('TRAIN-57: the training scheduled today opens the workout', () => {
  const todays = () => screen.queryByRole('button', { name: /agendado para hoje/ });

  it('asks the availability of today (local date)', async () => {
    useCycles.mockReturnValue(ok(cycles));
    await renderList();

    expect(useAvailable).toHaveBeenCalledWith('2026-12-04');
  });

  it('marks only the card whose template and cycle both match, and tapping it reports today', async () => {
    useCycles.mockReturnValue(ok(cycles));
    available(5, 4);
    await renderList();

    expect(screen.getAllByText('Agendado para hoje')).toHaveLength(1);
    expect(screen.queryByText('Executar')).toBeNull();
    await fireEvent.press(within(screen.getByTestId('cycle-4')).getByRole('button', { name: /agendado para hoje/ }));
    expect(onExecute).toHaveBeenCalledWith('2026-12-04');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('ONE-07: only the card of today has "Ver agendamentos", which opens the detail', async () => {
    useCycles.mockReturnValue(ok(cycles));
    available(5, 4);
    await renderList();

    expect(screen.getAllByText('Ver agendamentos')).toHaveLength(1);
    const link = within(screen.getByTestId('cycle-4')).getByRole('button', { name: 'Ver agendamentos de Treino A' });
    expect(link).toHaveStyle({ minHeight: 44 });
    await fireEvent.press(link);
    expect(onSelect).toHaveBeenCalledWith(4, 5);
    expect(onExecute).not.toHaveBeenCalled();
  });

  it('the other cycle with the same template still opens the detail', async () => {
    useCycles.mockReturnValue(ok(cycles));
    available(5, 4);
    await renderList();

    await fireEvent.press(within(screen.getByTestId('cycle-3')).getByRole('button', { name: /^Treino A/ }));
    expect(onSelect).toHaveBeenCalledWith(3, 5);
    expect(onExecute).not.toHaveBeenCalled();
  });

  it('marks nothing when nothing is scheduled today', async () => {
    useCycles.mockReturnValue(ok(cycles));
    available(null, null);
    await renderList();

    expect(todays()).toBeNull();
    expect(screen.queryByText('Agendado para hoje')).toBeNull();
  });

  it('marks nothing when only the template matches', async () => {
    useCycles.mockReturnValue(ok(cycles));
    available(6, 4);
    await renderList();

    expect(todays()).toBeNull();
  });
});

describe('theme tokens', () => {
  it('no literal color in the component file', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/cycle-list.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});

it('HARD-09: the card that opens a training has the minimum touch target', async () => {
  useCycles.mockReturnValue(ok(cycles));
  await renderList();

  expect(screen.getByRole('button', { name: /^Treino B/ })).toHaveStyle({ minHeight: 44 });
});
