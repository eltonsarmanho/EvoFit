import { fireEvent, render, screen } from '@testing-library/react-native';

import { CycleList } from '@/features/training/components/cycle-list';
import * as queries from '@/features/training/queries';
import type { AvailableTrainings, CycleTrainings } from '@/services/endpoints/diary';

jest.mock('@/features/training/queries', () => ({ useCycleTrainings: jest.fn(), useAvailableTrainings: jest.fn() }));

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [{ template_id: 99, name: 'Treino Livre', level: 0, frequency: null, exercise_count: 1, scheduled_count: 1, free: true }],
  },
];
const onSelect = jest.fn();
const onExecute = jest.fn();

function show(scheduledToday: boolean) {
  jest.mocked(queries.useCycleTrainings).mockReturnValue({
    data: { status: 'ok', data: cycles, source: 'network', fetchedAt: Date.now() },
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof queries.useCycleTrainings>);
  const data: AvailableTrainings = {
    date: '2026-12-04',
    templates: [],
    scheduled_template_id: scheduledToday ? 99 : null,
    scheduled_cycle_id: scheduledToday ? 3 : null,
  };
  jest.mocked(queries.useAvailableTrainings).mockReturnValue({
    data: { data, source: 'network', fetchedAt: Date.now() },
  } as unknown as ReturnType<typeof queries.useAvailableTrainings>);
  return render(<CycleList onSelect={onSelect} onExecute={onExecute} />);
}

beforeEach(() => jest.clearAllMocks());

describe('FREE-01, FREE-03: the card in the cycle', () => {
  it('has no level, and opens its detail', async () => {
    await show(false);

    expect(screen.getByText('Você escolhe as atividades')).toBeTruthy();
    expect(screen.queryByText(/Nível/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Treino Livre' }));

    expect(onSelect).toHaveBeenCalledWith(3, 99);
  });

  it('scheduled for today, a tap opens the record', async () => {
    await show(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Treino Livre, agendado para hoje' }));

    expect(onExecute).toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });
});
