import { render, screen, within } from '@testing-library/react-native';

import { ExerciseProgressList } from '@/features/diary/components/exercise-progress-list';
import type { ProgressionExercise } from '@/features/diary/use-progression';
import { groupTint, palette } from '@/theme/tokens';

const CAPTION = 'Do começo do ciclo até agora · 2 de 3 treinos feitos · 01/12 a 31/12';

const exercise = (id: number, name: string, ...loads: string[]): ProgressionExercise => ({
  id,
  name,
  entries: loads.map((weight, index) => ({ date: `2026-12-0${index + 1}`, weight })),
});
const show = (...exercises: ProgressionExercise[]) => render(<ExerciseProgressList exercises={exercises} caption={CAPTION} />);
const row = (id: number) => within(screen.getByTestId(`exercise-${id}`));
const headers = () => screen.queryAllByRole('header').map((node) => node.props.accessibilityLabel);

const font = globalThis as { testFontScale?: number };
afterEach(() => {
  font.testFontScale = 1;
});

it('CRG-06, CRG-07: first to last load and the whole percentage of the rise', async () => {
  await show(exercise(1, 'Supino', '8', '60', '10kg'));

  expect(row(1).getByText('▲ +25%')).toBeTruthy();
  expect(row(1).getByText('8 → 10 kg')).toBeTruthy();
});

it('CRG-06: decimals use a comma and the percentage is rounded', async () => {
  await show(exercise(1, 'Supino', '40', '42.5kg'));

  expect(row(1).getByText('40 → 42,5 kg')).toBeTruthy();
  expect(row(1).getByText('▲ +6%')).toBeTruthy();
});

it('CRG-06: a pyramid keeps what was registered and compares the highest load', async () => {
  await show(exercise(1, 'Agachamento', '10-20-30kg', '20-30-40kg'));

  expect(row(1).getByText('10-20-30 → 20-30-40 kg')).toBeTruthy();
  expect(row(1).getByText('▲ +33%')).toBeTruthy();
});

it('CRG-08: a smaller load', async () => {
  await show(exercise(1, 'Leg press', '140', '130'));

  expect(row(1).getByText('▼ -7%')).toBeTruthy();
  expect(row(1).getByText('140 → 130 kg')).toBeTruthy();
});

it('CRG-09: an equal load shows zero and only one load', async () => {
  await show(exercise(1, 'Crucifixo', '14', '14kg'));

  expect(row(1).getByText('= 0%')).toBeTruthy();
  expect(row(1).getByText('14 kg')).toBeTruthy();
  expect(row(1).queryByText(/→/)).toBeNull();
});

it.each([
  ['200', '200,5', '▲ <1%'],
  ['200', '199,5', '▼ <1%'],
])('CRG-10: from %s to %s is under one percent', async (first, last, badge) => {
  await show(exercise(1, 'Leg press', first, last));

  expect(row(1).getByText(badge)).toBeTruthy();
});

it('CRG-11: from bodyweight the difference is in kg', async () => {
  await show(exercise(1, 'Barra', '', '5'));

  expect(row(1).getByText('▲ +5 kg')).toBeTruthy();
  expect(row(1).getByText('Peso corporal → 5 kg')).toBeTruthy();
});

it('CRG-12: a single record is new', async () => {
  await show(exercise(1, 'Rosca', '10'));

  expect(row(1).getByText('Novo')).toBeTruthy();
  expect(row(1).getByText('10 kg')).toBeTruthy();
  expect(screen.queryByText(/subi/)).toBeNull();
});

it('CRG-13: the best load of the cycle appears only when it is above the last one', async () => {
  await show(exercise(1, 'Mesa flexora', '20', '45', '25'), exercise(2, 'Peck deck', '30', '35'));

  expect(row(1).getByText('Melhor: 45 kg')).toBeTruthy();
  expect(row(2).queryByText(/Melhor/)).toBeNull();
});

it('CRG-14: each exercise is one sentence for the screen reader', async () => {
  await show(
    exercise(1, 'Mesa flexora', '20', '45', '25'),
    exercise(2, 'Leg press', '140', '130'),
    exercise(3, 'Crucifixo', '14', '14'),
    exercise(4, 'Rosca', '10'),
    exercise(5, 'Barra', '', '5'),
    exercise(6, 'Remada', '200', '200,5'),
  );

  for (const label of [
    'Mesa flexora. De 20 kg para 25 kg. Subiu 25%. Melhor: 45 kg',
    'Leg press. De 140 kg para 130 kg. Caiu 7%. Melhor: 140 kg',
    'Crucifixo. 14 kg. Sem mudança',
    'Rosca. 10 kg. Primeiro registro',
    'Barra. De Peso corporal para 5 kg. Subiu 5 kg',
    'Remada. De 200 kg para 200,5 kg. Subiu menos de 1%',
  ]) {
    expect(screen.getByLabelText(label).props.accessible).toBe(true);
  }
});

it('CRG-15, CRG-16, CRG-17: the groups in order, with count and icon, and no empty group', async () => {
  await show(
    exercise(1, 'Rosca', '10'),
    exercise(2, 'Prancha', '40', '3x12'),
    exercise(3, 'Crucifixo', '14', '14'),
    exercise(4, 'Leg press', '140', '130'),
    exercise(5, 'Supino', '8', '10'),
  );

  expect(headers()).toEqual(['Subiram, 1', 'Caíram, 1', 'Sem mudança, 1', 'Sem comparação, 1', 'Primeiro registro, 1']);
  for (const group of ['up', 'down', 'same', 'other', 'first']) expect(screen.getByTestId(`group-icon-${group}`)).toBeTruthy();
});

it('CRG-17: a group without exercises has no title', async () => {
  await show(exercise(1, 'Supino', '8', '10'));

  expect(headers()).toEqual(['Subiram, 1']);
});

it('CRG-18, CRG-11: from the largest to the smallest percentage, kg gains last, ties in training order', async () => {
  await show(
    exercise(1, 'Cinco', '100', '105'),
    exercise(2, 'Corporal', '', '50'),
    exercise(3, 'VinteA', '10', '12'),
    exercise(4, 'VinteB', '20', '24'),
    exercise(5, 'MenosDez', '100', '90'),
    exercise(6, 'MenosDois', '100', '98'),
  );

  expect(screen.getAllByTestId(/^exercise-\d/).map((node) => node.props.testID)).toEqual(
    [3, 4, 1, 2, 6, 5].map((id) => `exercise-${id}`),
  );
});

it('CRG-19: a text that is not a weight goes apart, as it was registered', async () => {
  await show(exercise(1, 'Prancha', '40', '3x12'));

  expect(headers()).toEqual(['Sem comparação, 1']);
  expect(row(1).getByText('40 kg → 3x12')).toBeTruthy();
  expect(row(1).queryByText(/%/)).toBeNull();
  expect(screen.getByLabelText('Prancha. De 40 kg para 3x12. Sem comparação')).toBeTruthy();
});

it('CRG-20, CRG-21: the summary counts the comparable exercises, above the period', async () => {
  await show(
    exercise(1, 'Supino', '8', '10'),
    exercise(2, 'Peck', '30', '35'),
    exercise(3, 'Leg', '140', '130'),
    exercise(4, 'Rosca', '10'),
  );

  expect(screen.getByText('2 de 3 exercícios subiram')).toBeTruthy();
  const tree = JSON.stringify(screen.toJSON());
  expect(tree.indexOf('2 de 3 exercícios subiram')).toBeLessThan(tree.indexOf(CAPTION));
});

it('CRG-20: singular', async () => {
  await show(exercise(1, 'Supino', '8', '10'));

  expect(screen.getByText('1 de 1 exercício subiu')).toBeTruthy();
});

it('CRG-21: the period shows even before any session is loaded', async () => {
  await show();

  expect(screen.getByText(CAPTION)).toBeTruthy();
});

it.each([
  [1, 'row' as const],
  [2, 'column' as const],
])('at font scale %d the percentage sits in a %s with the name', async (scale, direction) => {
  font.testFontScale = scale;
  await show(exercise(1, 'Supino', '8', '10'));

  expect(screen.getByTestId('exercise-head-1')).toHaveStyle({ flexDirection: direction });
});

it('CRG-20: a single comparable exercise that did not rise is singular', async () => {
  await show(exercise(1, 'Supino', '10', '8'));

  expect(screen.getByText('0 de 1 exercício subiu')).toBeTruthy();
});

it('CRG-09: bodyweight at both ends did not change', async () => {
  await show(exercise(1, 'Barra', '', ''));

  expect(row(1).getByText('= 0%')).toBeTruthy();
  expect(row(1).getByText('Peso corporal')).toBeTruthy();
});

it.each([
  ['Subiram', ['8', '10'], '▲ +25%', 'success'],
  ['Caíram', ['10', '8'], '▼ -20%', 'warning'],
  ['Sem mudança', ['8', '8'], '= 0%', 'textMuted'],
] as const)('CRG-07, CRG-08, CRG-16: %s takes its color in the title, its background and the percentage', async (title, loads, badge, name) => {
  await show(exercise(1, 'Supino', ...loads));
  const color = palette.light[name];
  const header = screen.getByRole('header');

  expect(within(header).getByText(title)).toHaveStyle({ color });
  expect(screen.getByTestId(/^group-tint-/, { includeHiddenElements: true })).toHaveStyle({ backgroundColor: color, opacity: groupTint });
  expect(row(1).getByText(badge)).toHaveStyle({ color });
});

it('CRG-16: each group has its own icon', async () => {
  await show(
    exercise(1, 'Rosca', '10'),
    exercise(2, 'Prancha', '40', '3x12'),
    exercise(3, 'Crucifixo', '14', '14'),
    exercise(4, 'Leg press', '140', '130'),
    exercise(5, 'Supino', '8', '10'),
  );
  type Node = { props: Record<string, unknown>; children: (Node | string)[] | null };
  const find = (node: Node | string, id: string): Node | null => {
    if (typeof node === 'string') return null;
    if (node.props.testID === id) return node;
    for (const child of node.children ?? []) {
      const found = find(child, id);
      if (found) return found;
    }
    return null;
  };
  const root = screen.toJSON() as unknown as Node;
  // The drawing only: the color differs between groups and would hide a repeated icon.
  const drawings = ['up', 'down', 'same', 'other', 'first'].map((group) =>
    JSON.stringify(find(root, `group-icon-${group}`)!.children, (key, value) =>
      ['stroke', 'color', 'fill'].includes(key) ? undefined : value,
    ),
  );

  expect(new Set(drawings).size).toBe(5);
});
