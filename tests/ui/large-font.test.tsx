import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SegmentedControl } from '@/components/ui/segmented-control';
import { MonthGrid } from '@/features/diary/components/month-grid';
import { MonthHeader } from '@/features/diary/components/month-header';

const scale = globalThis as { testFontScale?: number };
afterEach(() => {
  scale.testFontScale = undefined;
});

const grid = () => (
  <MonthGrid
    year={2026}
    month={12}
    days={[{ date: '2026-12-02', scheduled_training: 'Treino A' }]}
    done={null}
    today="2026-12-04"
    onPressDay={jest.fn()}
  />
);
const options = [{ id: 'a', label: 'Calendário' }, { id: 'b', label: 'Progressão' }] as const;
// Side by side each choice takes an equal share of the row. Stacked, each takes the whole width.
const share = () => StyleSheet.flatten(screen.getByRole('tab', { name: 'Calendário' }).props.style).flex;

describe('HARD-06: a font twice the default', () => {
  it('lists the month with every name written instead of squeezing seven columns', async () => {
    scale.testFontScale = 2;
    await render(grid());

    expect(screen.getAllByRole('button')).toHaveLength(31);
    expect(screen.getByText('quarta-feira, 2 de dezembro de 2026, Treino A')).toBeTruthy();
    expect(screen.queryByText('Dom')).toBeNull();
  });

  it('keeps the grid at the default size', async () => {
    await render(grid());

    expect(screen.getByText('Dom')).toBeTruthy();
    expect(screen.queryByText('quarta-feira, 2 de dezembro de 2026, Treino A')).toBeNull();
  });

  it('stacks the choices so no word breaks', async () => {
    scale.testFontScale = 2;
    await render(<SegmentedControl options={options} value="a" onChange={jest.fn()} />);

    expect(share()).toBeUndefined();
  });

  it('keeps the choices side by side at the default size', async () => {
    await render(<SegmentedControl options={options} value="a" onChange={jest.fn()} />);

    expect(share()).toBe(1);
  });

  it('keeps both month buttons when they stack', async () => {
    scale.testFontScale = 2;
    await render(<MonthHeader view={{ year: 2026, month: 12 }} today={{ year: 2026, month: 12 }} onShift={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeTruthy();
  });

  // The share art is a picture of a fixed size with a text alternative, not interface text (share-completed-workout).
  it('no screen cuts a text or stops it from growing, except the axis of the bar chart and the share art', () => {
    const root = path.join(__dirname, '..', '..', 'src');
    const cutting = (fs.readdirSync(root, { recursive: true }) as string[])
      .filter((file) => /\.tsx?$/.test(file))
      .filter((file) => /numberOfLines|allowFontScaling=\{false\}|maxFontSizeMultiplier/.test(fs.readFileSync(path.join(root, file), 'utf8')));

    expect(cutting.sort()).toEqual([
      path.join('components', 'charts', 'stacked-bars.tsx'),
      path.join('features', 'share', 'components', 'art', 'parts.tsx'),
    ]);
  });
});
