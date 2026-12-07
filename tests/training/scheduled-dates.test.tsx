import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ScheduledDates } from '@/features/training/components/scheduled-dates';

const none = new Set<string>();
const done = new Set(['2026-12-09']);
const dates = [
  { date: '2026-12-07', has_executions: false, completed: false },
  { date: '2026-12-09', has_executions: true, completed: true },
];

describe('UNSCH-03, UNSCH-14: the list', () => {
  it('shows one "Agendado para dd/mm/aaaa" line per date', async () => {
    await render(<ScheduledDates done={done} dates={dates} concludedLocally={none} pendingDate={null} onRemove={jest.fn()} />);

    expect(screen.getByText('Agendado para 07/12/2026')).toBeTruthy();
    expect(screen.getByText('Agendado para 09/12/2026')).toBeTruthy();
  });

  it('renders nothing without dates (older backend) or with an empty list', async () => {
    const { rerender, toJSON } = await render(
      <ScheduledDates done={done} dates={undefined} concludedLocally={none} pendingDate={null} onRemove={jest.fn()} />,
    );
    expect(toJSON()).toBeNull();

    await rerender(<ScheduledDates done={done} dates={[]} concludedLocally={none} pendingDate={null} onRemove={jest.fn()} />);
    expect(toJSON()).toBeNull();
  });
});

describe('UNSCH-04, UNSCH-05: remove or concluded', () => {
  it('a date with no loads on the server or on the device has the button; one with executions says "Treino concluído"', async () => {
    await render(<ScheduledDates done={done} dates={dates} concludedLocally={none} pendingDate={null} onRemove={jest.fn()} />);

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByText('Remover agendamento')).toBeTruthy();
    expect(screen.getAllByText('Treino concluído')).toHaveLength(1);
  });

  it('a date concluded on the device has no button even when the server says no executions', async () => {
    await render(
      <ScheduledDates done={new Set(['2026-12-07', '2026-12-09'])} dates={dates} concludedLocally={new Set(['2026-12-07'])} pendingDate={null} onRemove={jest.fn()} />,
    );

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getAllByText('Treino concluído')).toHaveLength(2);
  });

  it('DIARY-40: an unfinished date says "Treino iniciado", without "concluído" and without the button', async () => {
    await render(
      <ScheduledDates done={done} dates={dates} concludedLocally={new Set(['2026-12-07'])} pendingDate={null} onRemove={jest.fn()} />,
    );

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Treino iniciado. Não pode ser removido.')).toBeTruthy();
    expect(screen.getAllByText('Treino concluído')).toHaveLength(1);
  });

  it('pressing the button reports the date of its line', async () => {
    const onRemove = jest.fn();
    await render(<ScheduledDates done={done} dates={dates} concludedLocally={none} pendingDate={null} onRemove={onRemove} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Remover agendamento de 07/12/2026' }));

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith('2026-12-07');
  });
});

describe('accessibility and tokens', () => {
  it('the date being removed has its button disabled, and does not report presses', async () => {
    const onRemove = jest.fn();
    await render(<ScheduledDates done={done} dates={dates} concludedLocally={none} pendingDate="2026-12-07" onRemove={onRemove} />);

    const button = screen.getByRole('button', { name: 'Remover agendamento de 07/12/2026' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('the button has role, label and a touch area of at least 44 points', async () => {
    await render(<ScheduledDates done={done} dates={dates} concludedLocally={none} pendingDate={null} onRemove={jest.fn()} />);

    const button = screen.getByRole('button', { name: 'Remover agendamento de 07/12/2026' });
    const style = StyleSheet.flatten(button.props.style);
    expect(style.minWidth ?? style.width).toBeGreaterThanOrEqual(44);
    expect(style.minHeight ?? style.height).toBeGreaterThanOrEqual(44);
  });

  it('no literal color in the component file', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/scheduled-dates.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});

it('DIARY-40: without `completed` (an older stored copy) it does not claim the workout is unfinished', async () => {
  await render(
    <ScheduledDates done={new Set()} dates={[{ date: '2026-12-07', has_executions: true }]} concludedLocally={none} pendingDate={null} onRemove={jest.fn()} />,
  );

  expect(screen.getByText('Este treino já tem registros. Não pode ser removido.')).toBeTruthy();
  expect(screen.queryByText(/iniciado|concluído/)).toBeNull();
});
