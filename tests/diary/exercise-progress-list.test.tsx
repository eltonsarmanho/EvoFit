import { render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ExerciseProgressList } from '@/features/diary/components/exercise-progress-list';
import type { ProgressionExercise } from '@/features/diary/use-progression';

const exercise = (id: number, name: string, ...loads: [string, string][]): ProgressionExercise => ({
  id,
  name,
  entries: loads.map(([date, weight]) => ({ date: `2026-12-${date}`, weight })),
});
const show = (...exercises: ProgressionExercise[]) => render(<ExerciseProgressList exercises={exercises} />);
const width = (id: number, day: string) => screen.queryByTestId(`bar-${id}-2026-12-${day}`)?.props.style.width;

const font = globalThis as { testFontScale?: number };
afterEach(() => {
  font.testFontScale = 1;
});

it('PROG-01, PROG-02: only the first and the last record, with the rise and proportional bars', async () => {
  await show(exercise(1, 'Supino', ['02', '40kg'], ['09', '60'], ['23', '45']));

  expect(screen.getByText('▲ Aumentou 5 kg (+12,5%)')).toBeTruthy();
  expect(screen.getByText('02/12')).toBeTruthy();
  expect(screen.getByText('23/12')).toBeTruthy();
  expect(screen.queryByText('09/12')).toBeNull();
  expect(screen.getByText('40 kg')).toBeTruthy();
  expect(screen.getByText('45 kg')).toBeTruthy();
  expect(screen.queryByText('60 kg')).toBeNull();
  expect(width(1, '23')).toBe('100%');
  expect(parseFloat(width(1, '02'))).toBeCloseTo(88.9, 1);
});

it('PROG-03: an equal load says there was no increase and keeps both', async () => {
  await show(exercise(1, 'Remada', ['02', '30'], ['23', '30kg']));

  expect(screen.getByText('= Sem aumento')).toBeTruthy();
  expect(screen.getAllByText('30 kg')).toHaveLength(2);
});

it('PROG-04: a smaller load says how much less', async () => {
  await show(exercise(1, 'Remada', ['02', '35'], ['23', '32,5']));

  expect(screen.getByText('▼ Sem aumento (2,5 kg a menos)')).toBeTruthy();
  expect(width(1, '02')).toBe('100%');
});

it('PROG-05: one record', async () => {
  await show(exercise(1, 'Remada', ['02', '30']));

  expect(screen.getByText('Primeiro registro')).toBeTruthy();
  expect(screen.getByText('30 kg')).toBeTruthy();
  expect(width(1, '02')).toBe('100%');
  expect(screen.queryByText(/com aumento/)).toBeNull();
});

it('PROG-06: from bodyweight there is no percentage and no bar for it', async () => {
  await show(exercise(1, 'Barra', ['02', ''], ['23', '10']));

  expect(screen.getByText('▲ Aumentou 10 kg')).toBeTruthy();
  expect(screen.getByText('Peso corporal')).toBeTruthy();
  expect(width(1, '02')).toBeUndefined();
  expect(width(1, '23')).toBe('100%');
});

it('bodyweight at both ends is no increase, without bars', async () => {
  await show(exercise(1, 'Barra', ['02', ''], ['23', '']));

  expect(screen.getByText('= Sem aumento')).toBeTruthy();
  expect(width(1, '23')).toBeUndefined();
});

it('PROG-07: a text that is not a weight is shown as it came, without bar or conclusion', async () => {
  await show(exercise(1, 'Prancha', ['02', '40'], ['23', '3x12']));

  expect(screen.getByText('40 kg')).toBeTruthy();
  expect(screen.getByText('3x12')).toBeTruthy();
  expect(screen.queryByText(/aumento|Aumentou/)).toBeNull();
  expect(width(1, '02')).toBeUndefined();
});

it('a pyramid shows what was registered and compares the highest load', async () => {
  await show(exercise(1, 'Agachamento', ['02', '10-20-30kg'], ['23', '20-30-40kg']));

  expect(screen.getByText('10-20-30 kg')).toBeTruthy();
  expect(screen.getByText('▲ Aumentou 10 kg (+33,3%)')).toBeTruthy();
});

it('PROG-08: counts the rises among the comparable exercises', async () => {
  await show(
    exercise(1, 'Supino', ['02', '40'], ['23', '45']),
    exercise(2, 'Remada', ['02', '30'], ['23', '30']),
    exercise(3, 'Rosca', ['23', '10']),
    exercise(4, 'Prancha', ['02', '3x12'], ['23', '3x15']),
  );

  expect(screen.getByText('1 de 2 exercícios com aumento')).toBeTruthy();
  const names = screen.getAllByText(/^(Supino|Remada|Rosca|Prancha)$/).map((node) => node.props.children);
  expect(names).toEqual(['Supino', 'Remada', 'Rosca', 'Prancha']);
});

it('PROG-08: singular for one comparable exercise', async () => {
  await show(exercise(1, 'Supino', ['02', '40'], ['23', '45']));

  expect(screen.getByText('1 de 1 exercício com aumento')).toBeTruthy();
});

it('PROG-10: each exercise is one sentence for the screen reader', async () => {
  await show(exercise(1, 'Supino', ['02', '40'], ['23', '45']), exercise(2, 'Rosca', ['09', '10']));

  expect(screen.getByLabelText('Supino. De 40 kg em 2 de dezembro para 45 kg em 23 de dezembro. Aumentou 5 kg (+12,5%)')).toBeTruthy();
  expect(screen.getByLabelText('Rosca. 10 kg em 9 de dezembro. Primeiro registro')).toBeTruthy();
});

it('with large text the bar goes below the date and the load, with every information kept', async () => {
  font.testFontScale = 2;
  await show(exercise(1, 'Supino', ['02', '40'], ['23', '45']));

  const card = screen.getByLabelText(/^Supino/);
  expect(within(card).getByText('45 kg')).not.toHaveStyle({ textAlign: 'right' });
  expect(width(1, '23')).toBe('100%');
});

it('writes a load stored with a dot with a decimal comma', async () => {
  await show(exercise(1, 'Supino', ['02', '40'], ['23', '42.5kg']));

  expect(screen.getByText('42,5 kg')).toBeTruthy();
});

it('PROG-10: the card is one element for the screen reader', async () => {
  await show(exercise(1, 'Supino', ['02', '40'], ['23', '45']));

  expect(screen.getByLabelText(/^Supino/).props.accessible).toBe(true);
});

it('PROG-01: both load columns have the same width, so the two bars share one scale', async () => {
  await show(exercise(1, 'Leg press', ['02', '40'], ['23', '100']));

  const widths = ['40 kg', '100 kg'].map((text) => StyleSheet.flatten(screen.getByText(text).props.style).width);
  expect(widths[0]).toBeGreaterThan(0);
  expect(widths[1]).toBe(widths[0]);
});

it.each([
  [1, ['date', 'bar', 'load']],
  [2, ['date', 'load', 'bar']],
])('at font scale %d the order is %j', async (scale, order) => {
  font.testFontScale = scale;
  await show(exercise(1, 'Supino', ['02', '40']));

  const tree = JSON.stringify(screen.toJSON());
  const at = { date: tree.indexOf('02/12'), bar: tree.indexOf('bar-1-2026-12-02'), load: tree.indexOf('"40 kg"') };
  expect([...order].sort((a, b) => at[a as keyof typeof at] - at[b as keyof typeof at])).toEqual(order);
});
