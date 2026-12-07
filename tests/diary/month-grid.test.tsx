import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { MonthGrid } from '@/features/diary/components/month-grid';
import { palette } from '@/theme/tokens';

const LONG_4 = 'sexta-feira, 4 de dezembro de 2026';

function grid(overrides: Partial<React.ComponentProps<typeof MonthGrid>> = {}) {
  return <MonthGrid year={2026} month={12} days={[]} done={null} today="2026-12-04" onPressDay={jest.fn()} {...overrides} />;
}

describe('DIARY-01: structure', () => {
  it('shows the weekday header Dom to Sáb', async () => {
    await render(grid());

    for (const name of ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']) expect(screen.getByText(name)).toBeTruthy();
  });

  it('renders every day of December 2026 (31 cells) and nothing for the padding', async () => {
    await render(grid());

    expect(screen.getAllByRole('button')).toHaveLength(31);
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('31')).toBeTruthy();
  });

  it('renders 28 cells in a non-leap February and 29 in a leap one', async () => {
    await render(grid({ year: 2027, month: 2 }));
    expect(screen.getAllByRole('button')).toHaveLength(28);

    await render(grid({ year: 2028, month: 2 }));
    expect(screen.getAllByRole('button')).toHaveLength(29);
  });

  it('tapping a cell reports its date', async () => {
    const onPressDay = jest.fn();
    await render(grid({ onPressDay }));

    await fireEvent.press(screen.getByRole('button', { name: `${LONG_4}, hoje` }));

    expect(onPressDay).toHaveBeenCalledWith('2026-12-04');
  });
});

describe('DIARY-09: data reaches the right cell', () => {
  it('a day missing from days[] renders without marks', async () => {
    await render(grid({ days: [{ date: '2026-12-02', scheduled_training: 'Treino A' }] }));

    expect(screen.getAllByTestId('day-dot')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /^quarta-feira, 2 de dezembro de 2026, Treino A$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'quinta-feira, 3 de dezembro de 2026' })).toBeTruthy();
  });

  it('the zone chip lands on its day', async () => {
    await render(grid({ days: [{ date: '2026-12-10', intensity_zone: 'Zona 3' }] }));

    expect(screen.getAllByText('Z3')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'quinta-feira, 10 de dezembro de 2026, Zona 3' })).toBeTruthy();
  });

  it('done marks only the dates in the set; null marks none', async () => {
    const days = [
      { date: '2026-12-02', scheduled_training: 'Treino A' },
      { date: '2026-12-03', scheduled_training: 'Treino B' },
    ];
    await render(grid({ days, done: new Set(['2026-12-02']) }));

    expect(screen.getAllByTestId('day-check', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'quarta-feira, 2 de dezembro de 2026, Treino A, Treino concluído' })).toBeTruthy();

    await render(grid({ days, done: null }));
    expect(screen.queryAllByTestId('day-check', { includeHiddenElements: true })).toHaveLength(0);
  });

  it('highlights only the cell of today', async () => {
    await render(grid());

    const highlighted = screen
      .getAllByRole('button')
      .filter((cell) => StyleSheet.flatten(cell.props.style).borderColor === palette.light.primary);
    expect(highlighted).toHaveLength(1);
    expect(highlighted[0].props.accessibilityLabel).toBe(`${LONG_4}, hoje`);
  });
});
