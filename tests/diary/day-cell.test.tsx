import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { DayCell } from '@/features/diary/components/day-cell';
import { palette } from '@/theme/tokens';

const DATE = '2026-12-04';
const LONG = 'sexta-feira, 4 de dezembro de 2026';

describe('DIARY-05, DIARY-06, DIARY-07: marks', () => {
  it('a day without data shows the number and no marks', async () => {
    await render(<DayCell date={DATE} onPress={jest.fn()} />);

    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.queryByTestId('day-dot')).toBeNull();
    expect(screen.queryByTestId('day-check', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText(/^(Z\d|S\/FC)$/)).toBeNull();
    expect(screen.getByLabelText(LONG)).toBeTruthy();
  });

  it('shows the dot only with a scheduled training', async () => {
    await render(<DayCell date={DATE} data={{ date: DATE, scheduled_training: 'Treino A' }} onPress={jest.fn()} />);

    expect(screen.getByTestId('day-dot')).toBeTruthy();
    expect(screen.queryByTestId('day-check', { includeHiddenElements: true })).toBeNull();
  });

  it('the dot is decorative: no text of its own, the cell label carries the training name (DIARY-05)', async () => {
    await render(<DayCell date={DATE} data={{ date: DATE, scheduled_training: 'Treino A' }} onPress={jest.fn()} />);

    const dot = screen.getByTestId('day-dot');
    expect(dot.props.accessibilityLabel).toBeUndefined();
    expect(screen.queryByText('Treino agendado')).toBeNull();
    expect(screen.getByRole('button').props.accessibilityLabel).toBe(`${LONG}, Treino A`);
  });

  it('shows the check only when concluded', async () => {
    await render(<DayCell date={DATE} data={{ date: DATE, scheduled_training: 'Treino A' }} done onPress={jest.fn()} />);

    expect(screen.getByTestId('day-check', { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows the chip only with a valid zone', async () => {
    await render(<DayCell date={DATE} data={{ date: DATE, intensity_zone: 'Zona 3' }} onPress={jest.fn()} />);
    expect(screen.getByText('Z3')).toBeTruthy();
    expect(screen.queryByTestId('day-dot')).toBeNull();
  });

  it('an invalid zone shows no chip and is not in the label', async () => {
    await render(<DayCell date={DATE} data={{ date: DATE, intensity_zone: 'Zona 9' }} onPress={jest.fn()} />);

    expect(screen.queryByText('Z9')).toBeNull();
    expect(screen.getByLabelText(LONG)).toBeTruthy();
  });
});

describe('DIARY-09: accessibility label and today', () => {
  it('has the long date, the training, "Treino concluído" and the zone when they exist', async () => {
    await render(
      <DayCell date={DATE} data={{ date: DATE, scheduled_training: 'Treino A', intensity_zone: 'Zona 3' }} done onPress={jest.fn()} />,
    );

    expect(screen.getByRole('button', { name: `${LONG}, Treino A, Treino concluído, Zona 3` })).toBeTruthy();
  });

  it('has the training without "concluído" while not done', async () => {
    await render(<DayCell date={DATE} data={{ date: DATE, scheduled_training: 'Treino A' }} onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: `${LONG}, Treino A` })).toBeTruthy();
  });

  it('highlights today with the primary border and says "hoje", not "selected"', async () => {
    await render(<DayCell date={DATE} today onPress={jest.fn()} />);

    const cell = screen.getByRole('button');
    expect(StyleSheet.flatten(cell.props.style).borderColor).toBe(palette.light.primary);
    expect(cell.props.accessibilityLabel).toBe(`${LONG}, hoje`);
    expect(cell.props.accessibilityState?.selected).toBeUndefined();
  });

  it('does not highlight other days', async () => {
    await render(<DayCell date={DATE} onPress={jest.fn()} />);

    const cell = screen.getByRole('button');
    expect(StyleSheet.flatten(cell.props.style).borderColor).toBe(palette.light.border);
    expect(cell.props.accessibilityLabel).toBe(LONG);
  });
});

describe('DIARY-11: tap', () => {
  it('calls onPress with the date', async () => {
    const onPress = jest.fn();
    await render(<DayCell date={DATE} onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button'));

    expect(onPress).toHaveBeenCalledWith(DATE);
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/diary/components/day-cell.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  expect(source).toContain('useTheme');
});
