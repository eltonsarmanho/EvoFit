import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { PixelRatio, StyleSheet } from 'react-native';

import { StackedBars, type StackColumn } from '@/components/charts/stacked-bars';
import { weeklyStacks } from '@/features/evolution/domain/charts';
import { effortText, zoneTitle } from '@/features/evolution/domain/copy';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import { palette } from '@/theme/tokens';

const stacks = weeklyStacks([
  {
    date: '2026-12-07',
    zones: [
      { zona: 'Aeróbico Leve (Zona 2)', trimp: 30 },
      { zona: 'Recuperação Ativa (Zona 1)', trimp: 10 },
    ],
  },
  { date: '2026-11-30', zones: [{ zona: 'Aeróbico Leve (Zona 2)', trimp: 20 }] },
]);

const columns: StackColumn[] = stacks.map((stack) => ({
  key: stack.date,
  label: formatDate(stack.date),
  total: stack.total,
  accessibilityLabel: `Semana de ${formatDate(stack.date)}: ${effortText(stack.total)}`,
  segments: stack.segments.map((segment) => ({
    key: `z${segment.zone}`,
    label: zoneTitle(segment.zone),
    value: segment.value,
    color: `zone${segment.zone}` as StackColumn['segments'][number]['color'],
  })),
}));
const format = (value: number) => formatNumber(value, 0);
const UNIT = 'pontos de esforço';
const CAPTION = 'semana de';
/** `count` weeks, the week `i` with total `i + 1` points, starting 01/01 in steps of 7 days. */
const weekLabel = (i: number) => formatDate(new Date(Date.UTC(2026, 0, 1 + i * 7)).toISOString().slice(0, 10));
const weeks = (count: number): StackColumn[] =>
  Array.from({ length: count }, (_, i) => ({
    key: `w${i}`,
    label: weekLabel(i),
    total: (i + 1) * 10,
    accessibilityLabel: `Semana de ${weekLabel(i)}: ${effortText((i + 1) * 10)}`,
    segments: [{ key: 'z2', label: zoneTitle(2), value: (i + 1) * 10, color: 'zone2' }],
  }));
const HIDDEN = { includeHiddenElements: true };
beforeEach(() => {
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
});
afterEach(() => jest.restoreAllMocks());
const style = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);
const bars = (list: StackColumn[], extra: Partial<React.ComponentProps<typeof StackedBars>> = {}) =>
  render(<StackedBars columns={list} formatValue={format} unit={UNIT} axisCaption={CAPTION} {...extra} />);
/** Text of the Y marks, read from the rendered tree. */
const yMarks = () => screen.getAllByTestId('y-label', HIDDEN).map((node) => node.props.children as string);

describe('StackedBars axes (ECL-05)', () => {
  it('writes the unit and three whole-number marks on the value axis', async () => {
    await bars(columns);

    expect(screen.getByText('pontos de esforço')).toBeTruthy();
    expect(yMarks()).toEqual(['0', '20', '40']);
  });

  it('writes "semana de" and the start date under the columns', async () => {
    await bars(columns);

    expect(screen.getAllByText('semana de', HIDDEN)).toHaveLength(2);
    expect(screen.getByText('30/11', HIDDEN)).toBeTruthy();
    expect(screen.getByText('07/12', HIDDEN)).toBeTruthy();
  });

  it('writes no number over a bar at 2, 6 and 14 weeks: the only numbers are the axis marks, the dates and the zone legend', async () => {
    for (const count of [2, 6, 14]) {
      const view = await bars(weeks(count));
      const allowed = new Set([...yMarks(), ...weeks(count).map((column) => column.label)]);
      const numbers = screen.queryAllByText(/\d/, HIDDEN).map((node) => node.props.children as string);
      for (const text of numbers) expect(allowed.has(text) || /^Zona \d · /.test(text)).toBe(true);
      for (const column of weeks(count)) expect(within(screen.getByTestId(`column-${column.key}`)).queryAllByText(/./, HIDDEN)).toEqual([]);
      await view.unmount();
    }
  });

  it('sizes the columns by the axis maximum and the segments by their points', async () => {
    await bars(columns);

    expect(style('stack-2026-12-07').height).toBe(140);
    expect(style('stack-2026-11-30').height).toBe(70);
    expect(style('segment-2026-12-07-z1').height).toBe(35);
    expect(style('segment-2026-12-07-z2').height).toBe(105);
  });

  it('does not break when every total is 0 (the caller shows the empty state)', async () => {
    await bars([{ key: 'w', label: '30/11', total: 0, accessibilityLabel: 'Semana de 30/11: 0 pontos de esforço', segments: [] }]);

    expect(style('stack-w').height).toBe(0);
    expect(yMarks()).toEqual(['0', '1', '2']);
    expect(screen.getByLabelText('Semana de 30/11: 0 pontos de esforço')).toBeTruthy();
  });
});

describe('StackedBars segments and legend (ECL-04, ECL-07)', () => {
  it('stacks the segments in the order given (zones ascending) and paints them with theme tokens', async () => {
    await bars(columns);

    const column = screen.getByTestId('stack-2026-12-07');
    expect(column.props.style.flexDirection).toBe('column-reverse');
    expect(column.children.map((child) => (child as unknown as { props: { testID: string } }).props.testID)).toEqual([
      'segment-2026-12-07-z1',
      'segment-2026-12-07-z2',
    ]);
    expect(style('segment-2026-12-07-z1').backgroundColor).toBe(palette.light.zone1);
    expect(style('segment-2026-12-07-z2').backgroundColor).toBe(palette.light.zone2);
  });

  it('names every zone present in a text legend, once, with its meaning, in order', async () => {
    await bars(columns);

    expect(screen.getAllByText('Zona 1 · Muito leve')).toHaveLength(1);
    expect(screen.getAllByText('Zona 2 · Leve')).toHaveLength(1);
    expect(screen.queryByText(/Zona 3/)).toBeNull();
  });

  it('gives each column the label it was handed, with the full term and the unit', async () => {
    await bars(columns);

    expect(screen.getByLabelText('Semana de 07/12: 40 pontos de esforço')).toBeTruthy();
    expect(screen.getByLabelText('Semana de 30/11: 20 pontos de esforço')).toBeTruthy();
  });
});

describe('StackedBars selection (ECL-06)', () => {
  it('a tap on a column calls onSelect with its index', async () => {
    const onSelect = jest.fn();
    await bars(columns, { onSelect, selectedIndex: 1 });

    await fireEvent.press(screen.getByTestId('column-2026-11-30'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(0);
  });

  it('marks only the selected column as selected, with an outline and a fill, not only a color', async () => {
    await bars(columns, { onSelect: jest.fn(), selectedIndex: 1 });

    const selected = screen.getByTestId('column-2026-12-07');
    const other = screen.getByTestId('column-2026-11-30');
    expect(selected.props.accessibilityState.selected).toBe(true);
    expect(other.props.accessibilityState.selected).toBe(false);
    expect(StyleSheet.flatten(selected.props.style)).toMatchObject({
      outlineWidth: 2,
      outlineColor: palette.light.text,
      backgroundColor: palette.light.surfaceMuted,
    });
    expect(StyleSheet.flatten(other.props.style).outlineWidth).toBe(0);
    expect(StyleSheet.flatten(other.props.style).backgroundColor).toBeUndefined();
  });

  it('each column is a button as tall as the plot (140), above the 44 pt minimum', async () => {
    await bars(columns, { onSelect: jest.fn(), selectedIndex: 0 });

    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(style('column-2026-12-07').height).toBe(140);
  });
});

describe('StackedBars date labels at 7, 30 and 90 days (ECL-05)', () => {
  /** Left edge and width of every written date label, in order. */
  const written = (list: StackColumn[]) =>
    list.flatMap((column) => {
      const node = screen.queryByTestId(`x-label-${column.key}`, HIDDEN);
      const { left, width } = StyleSheet.flatten(node?.props.style ?? {});
      return node ? [{ left: left as number, width: width as number }] : [];
    });

  it.each([2, 5, 6, 9, 13, 14])('with %i weeks no two labels overlap and none leaves the plot', async (count) => {
    const list = weeks(count);
    await bars(list);

    const labels = written(list);
    expect(labels.length).toBeGreaterThanOrEqual(1);
    for (let i = 1; i < labels.length; i += 1) expect(labels[i].left).toBeGreaterThanOrEqual(labels[i - 1].left + labels[i - 1].width);
    for (const label of labels) expect(label.left + label.width).toBeLessThanOrEqual(240);
  });

  it('writes every date when the weeks are few and thins them when they are many, the screen reader keeping all', async () => {
    await bars(weeks(2));
    expect(screen.getAllByText('semana de', HIDDEN)).toHaveLength(2);
    await screen.unmount();

    await bars(weeks(14));
    const count = screen.getAllByText('semana de', HIDDEN).length;
    expect(count).toBeGreaterThan(1);
    expect(count).toBeLessThan(14);
    expect(screen.getByText(weekLabel(0), HIDDEN)).toBeTruthy();
    for (let i = 0; i < 14; i += 1) expect(screen.getByLabelText(`Semana de ${weekLabel(i)}: ${effortText((i + 1) * 10)}`)).toBeTruthy();
  });

  it('widens the room each label takes with the system font size, so larger text still does not overlap', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1.6);
    const list = weeks(6);
    await bars(list);

    const labels = written(list);
    expect(labels[0].width).toBeCloseTo(64 * 1.5);
    for (let i = 1; i < labels.length; i += 1) expect(labels[i].left).toBeGreaterThanOrEqual(labels[i - 1].left + labels[i - 1].width);
    for (const label of labels) expect(label.left + label.width).toBeLessThanOrEqual(240);
    // the axis texts stop growing where the room reserved for them stops, so they are never cut
    expect(screen.getByText(weekLabel(0), HIDDEN).props.maxFontSizeMultiplier).toBe(1.5);
    expect(screen.getAllByTestId('y-label', HIDDEN)[0].props.maxFontSizeMultiplier).toBe(1.5);
  });

  it('hides the date labels from the screen reader: each column already says its week', async () => {
    await bars(weeks(3));

    expect(screen.getByTestId('x-label-w0', HIDDEN).parent?.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});

describe('StackedBars theme (EVO-21)', () => {
  it('uses only theme tokens: no literal color in the sources', () => {
    for (const file of ['bar-list.tsx', 'stacked-bars.tsx']) {
      const source = fs.readFileSync(path.join(__dirname, '../../src/components/charts', file), 'utf8');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/(rgb|hsl)a?\(/);
      expect(source).toContain('useTheme');
    }
  });
});

it('HARD-08: separates the segments of a column, except above the top one', async () => {
  await bars(columns);

  expect(screen.getByTestId('segment-2026-12-07-z1', HIDDEN)).toHaveStyle({ borderTopWidth: 2 });
  expect(screen.getByTestId('segment-2026-12-07-z2', HIDDEN)).toHaveStyle({ borderTopWidth: 0 });
});
