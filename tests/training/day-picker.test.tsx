import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { DayPicker } from '@/features/training/components/day-picker';

const FAKE = ['nextTick', 'setImmediate', 'queueMicrotask'] as const;

function pinClock(year: number, month: number, day: number, hour: number, minute = 0, second = 0) {
  jest.useFakeTimers({ now: new Date(year, month - 1, day, hour, minute, second), doNotFake: [...FAKE] });
}

function dayLabels() {
  return screen.getAllByRole('radio').map((node) => node.props.accessibilityLabel as string);
}

afterEach(() => jest.useRealTimers());

describe('TRAIN-58: days of the cycle from today', () => {
  it('lists at most 14 days, from today, and marks today as "Hoje"', async () => {
    pinClock(2026, 12, 4, 12);
    await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2026-12-31" selected={null} onSelect={jest.fn()} />);

    const labels = dayLabels();
    expect(labels).toHaveLength(14);
    expect(labels[0]).toBe('Hoje');
    expect(labels[1]).toBe('Sáb 05/12');
    expect(labels[13]).toBe('Qui 17/12');
    expect(screen.getAllByText('Hoje')).toHaveLength(1);
  });

  it('stops at the cycle end', async () => {
    pinClock(2026, 12, 4, 12);
    await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2026-12-06" selected={null} onSelect={jest.fn()} />);

    expect(dayLabels()).toEqual(['Hoje', 'Sáb 05/12', 'Dom 06/12']);
  });

  it('lists only today when the cycle ends today', async () => {
    pinClock(2026, 12, 4, 12);
    await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2026-12-04" selected={null} onSelect={jest.fn()} />);

    expect(dayLabels()).toEqual(['Hoje']);
  });

  it('never lists a day before the cycle start', async () => {
    pinClock(2026, 12, 4, 12);
    await render(<DayPicker cycleStart="2026-12-08" cycleEnd="2026-12-10" selected={null} onSelect={jest.fn()} />);

    expect(dayLabels()).toEqual(['Ter 08/12', 'Qua 09/12', 'Qui 10/12']);
    expect(screen.queryByText('Hoje')).toBeNull();
  });

  it('crosses the month and year change', async () => {
    pinClock(2026, 12, 30, 12);
    await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2027-01-02" selected={null} onSelect={jest.fn()} />);

    expect(dayLabels()).toEqual(['Hoje', 'Qui 31/12', 'Sex 01/01', 'Sáb 02/01']);
  });

  it('a cycle that already ended has no days to choose', async () => {
    pinClock(2026, 12, 4, 12);
    await render(<DayPicker cycleStart="2026-11-01" cycleEnd="2026-11-30" selected={null} onSelect={jest.fn()} />);

    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByText('Não há dias disponíveis neste ciclo.')).toBeTruthy();
  });

  it('just before local midnight "Hoje" is still that day (no UTC off-by-one)', async () => {
    pinClock(2026, 12, 4, 23, 59, 30);
    const onSelect = jest.fn();
    await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2026-12-31" selected={null} onSelect={onSelect} />);

    await fireEvent.press(screen.getByLabelText('Hoje'));

    expect(onSelect).toHaveBeenCalledWith('2026-12-04');
  });

  it('just after local midnight "Hoje" is the new day', async () => {
    pinClock(2026, 12, 5, 0, 0, 30);
    const onSelect = jest.fn();
    await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2026-12-31" selected={null} onSelect={onSelect} />);

    await fireEvent.press(screen.getByLabelText('Hoje'));

    expect(onSelect).toHaveBeenCalledWith('2026-12-05');
    expect(dayLabels()[1]).toBe('Dom 06/12');
  });
});

describe('TRAIN-58: choosing a day', () => {
  it('reports the chosen day as YYYY-MM-DD', async () => {
    pinClock(2026, 12, 4, 12);
    const onSelect = jest.fn();
    await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2026-12-31" selected={null} onSelect={onSelect} />);

    await fireEvent.press(screen.getByLabelText('Sáb 05/12'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('2026-12-05');
  });

  it('marks only the selected day as checked', async () => {
    pinClock(2026, 12, 4, 12);
    await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2026-12-31" selected="2026-12-05" onSelect={jest.fn()} />);

    const checked = screen.getAllByRole('radio').filter((node) => node.props.accessibilityState?.checked === true);
    expect(checked.map((node) => node.props.accessibilityLabel)).toEqual(['Sáb 05/12']);
  });

  it('no literal color in the component file', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/day-picker.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});

it('HARD-09: every day has the minimum touch target', async () => {
  pinClock(2026, 12, 7, 12);
  await render(<DayPicker cycleStart="2026-12-01" cycleEnd="2026-12-09" selected={null} onSelect={jest.fn()} />);

  const days = screen.getAllByRole('radio');
  expect(days.length).toBeGreaterThan(0);
  for (const day of days) expect(day).toHaveStyle({ minHeight: 44 });
  jest.useRealTimers();
});
