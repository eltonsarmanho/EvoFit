import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { StackedBars, type StackColumn } from '@/components/charts/stacked-bars';
import { weeklyStacks } from '@/features/evolution/domain/charts';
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
  segments: stack.segments.map((segment) => ({
    key: `z${segment.zone}`,
    label: segment.label,
    value: segment.value,
    color: `zone${segment.zone}` as StackColumn['segments'][number]['color'],
  })),
}));
const format = (value: number) => formatNumber(value);
/** `count` weeks, the week `i` with total `i + 1`, labelled `dd/mm` from 01/01 in steps of 7 days. */
const weekLabel = (i: number) => formatDate(new Date(Date.UTC(2026, 0, 1 + i * 7)).toISOString().slice(0, 10));
const weeks = (count: number): StackColumn[] =>
  Array.from({ length: count }, (_, i) => ({
    key: `w${i}`,
    label: weekLabel(i),
    total: i + 1,
    segments: [{ key: 'z2', label: 'Zona 2', value: i + 1, color: 'zone2' }],
  }));
const style = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);

describe('StackedBars (EVO-04, EVO-07)', () => {
  it('shows the total of each week on top and the week under its column', async () => {
    await render(<StackedBars columns={columns} formatValue={format} />);

    expect(screen.getByText('20,0')).toBeTruthy();
    expect(screen.getByText('40,0')).toBeTruthy();
    expect(screen.getByText('30/11')).toBeTruthy();
    expect(screen.getByText('07/12')).toBeTruthy();
  });

  it('sizes the columns by the largest total and the segments by their TRIMP', async () => {
    await render(<StackedBars columns={columns} formatValue={format} />);

    expect(style('stack-2026-12-07').height).toBe(140);
    expect(style('stack-2026-11-30').height).toBe(70);
    expect(style('segment-2026-12-07-z1').height).toBe(35);
    expect(style('segment-2026-12-07-z2').height).toBe(105);
  });

  it('stacks the segments in the order given (zones ascending) and paints them with theme tokens', async () => {
    await render(<StackedBars columns={columns} formatValue={format} />);

    const column = screen.getByTestId('stack-2026-12-07');
    expect(column.props.style.flexDirection).toBe('column-reverse');
    expect(column.children.map((child) => (child as unknown as { props: { testID: string } }).props.testID)).toEqual([
      'segment-2026-12-07-z1',
      'segment-2026-12-07-z2',
    ]);
    expect(style('segment-2026-12-07-z1').backgroundColor).toBe(palette.light.zone1);
    expect(style('segment-2026-12-07-z2').backgroundColor).toBe(palette.light.zone2);
  });

  it('names every zone present in a text legend, once, in order', async () => {
    await render(<StackedBars columns={columns} formatValue={format} />);

    expect(screen.getAllByText('Zona 1')).toHaveLength(1);
    expect(screen.getAllByText('Zona 2')).toHaveLength(1);
    expect(screen.queryByText('Zona 3')).toBeNull();
  });

  it('gives each column a label with the week total and the value of each zone', async () => {
    await render(<StackedBars columns={columns} formatValue={format} />);

    expect(screen.getByLabelText('07/12: 40,0. Zona 1: 10,0; Zona 2: 30,0')).toBeTruthy();
    expect(screen.getByLabelText('30/11: 20,0. Zona 2: 20,0')).toBeTruthy();
  });

  it('writes the label and total of every column up to 6 columns', async () => {
    await render(<StackedBars columns={weeks(6)} formatValue={format} />);

    for (let i = 0; i < 6; i += 1) expect(screen.getByText(weekLabel(i))).toBeTruthy();
    expect(screen.getAllByText(/^\d+,0$/)).toHaveLength(6);
  });

  it('with more columns only every Nth writes its label and total, none is cut and the screen reader keeps all', async () => {
    await render(<StackedBars columns={weeks(14)} formatValue={format} />);

    // 14 columns: every 3rd (0, 3, 6, 9, 12)
    for (const i of [0, 3, 6, 9, 12]) expect(screen.getByText(weekLabel(i))).toBeTruthy();
    for (const i of [1, 2, 4, 5, 7, 8, 10, 11, 13]) expect(screen.queryByText(weekLabel(i))).toBeNull();
    expect(screen.getAllByText(/^\d+,0$/)).toHaveLength(5);
    for (let i = 0; i < 14; i += 1) expect(screen.getByLabelText(`${weekLabel(i)}: ${i + 1},0. Zona 2: ${i + 1},0`)).toBeTruthy();
    expect(screen.getByText(weekLabel(0)).props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(screen.getByText(weekLabel(0)).props.style).width).toBeGreaterThanOrEqual(48);
  });

  it('does not break when every total is 0 (the caller shows the empty state)', async () => {
    await render(
      <StackedBars columns={[{ key: 'w', label: '30/11', total: 0, segments: [] }]} formatValue={format} />,
    );

    expect(style('stack-w').height).toBe(0);
    expect(screen.getByLabelText('30/11: 0,0')).toBeTruthy();
  });

  it('uses only theme tokens: no literal color in the sources (EVO-21)', () => {
    for (const file of ['bar-list.tsx', 'stacked-bars.tsx']) {
      const source = fs.readFileSync(path.join(__dirname, '../../src/components/charts', file), 'utf8');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/(rgb|hsl)a?\(/);
      expect(source).toContain('useTheme');
    }
  });
});
