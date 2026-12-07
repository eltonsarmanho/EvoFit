import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { BarList, type BarRow } from '@/components/charts/bar-list';
import { intensityRows } from '@/features/evolution/domain/charts';
import { formatNumber } from '@/features/evolution/domain/format';
import { palette } from '@/theme/tokens';

const count = (value: number) => formatNumber(value, 0);
const widthOf = (key: string) => StyleSheet.flatten(screen.getByTestId(`bar-${key}`).props.style);

const rows: BarRow[] = [
  { key: 'z0', label: 'Zona 0', value: 0, color: 'zone0' },
  { key: 'z1', label: 'Zona 1', value: 5, color: 'zone1' },
  { key: 'z2', label: 'Zona 2', value: 10, color: 'zone2' },
];

describe('BarList (EVO-03, EVO-07)', () => {
  it('sizes each bar by its share of the largest value', async () => {
    await render(<BarList rows={rows} formatValue={count} />);

    expect(widthOf('z2').width).toBe('100%');
    expect(widthOf('z1').width).toBe('50%');
  });

  it('keeps a zero row with label and value but without a bar', async () => {
    await render(<BarList rows={rows} formatValue={count} />);

    expect(widthOf('z0')).toMatchObject({ width: '0%', minWidth: 0 });
    expect(screen.getByText('Zona 0')).toBeTruthy();
    expect(screen.getByLabelText('Zona 0: 0')).toBeTruthy();
  });

  it('gives a tiny positive value a minimum visible width', async () => {
    await render(
      <BarList rows={[{ key: 'a', label: 'Zona 1', value: 1, color: 'zone1' }, { key: 'b', label: 'Zona 2', value: 1000, color: 'zone2' }]} formatValue={count} />,
    );

    expect(widthOf('a').minWidth).toBeGreaterThan(0);
  });

  it('shows "Zona N" and the quantity as text on every bar, not only color', async () => {
    const intensity = intensityRows([
      { zona: 'Recuperação Ativa (Zona 1)', quantidade: 3 },
      { zona: 'Aeróbico Leve (Zona 2)', quantidade: 5 },
    ]);
    await render(
      <BarList
        rows={intensity.map((row) => ({ key: `z${row.zone}`, label: row.label, value: row.value, color: `zone${row.zone}` as BarRow['color'] }))}
        formatValue={count}
      />,
    );

    expect(screen.getByText('Zona 1')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByLabelText('Zona 2: 5')).toBeTruthy();
  });

  it('writes a long zone name whole, with its value and unit, without a line limit (ECL-04)', async () => {
    await render(
      <BarList
        rows={[{ key: 'a', label: 'Zona 1 · Muito leve', value: 4, color: 'zone1' }]}
        formatValue={(value) => `${count(value)} sessões`}
      />,
    );

    expect(screen.getByText('Zona 1 · Muito leve').props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(screen.getByText('Zona 1 · Muito leve').props.style).width).toBeUndefined();
    expect(screen.getByText('4 sessões')).toBeTruthy();
  });

  it('reads the row accessibility label when given', async () => {
    await render(
      <BarList
        rows={[{ key: 'z1', label: 'Zona 1', value: 3, color: 'zone1', accessibilityLabel: 'Zona 1, Recuperação Ativa: 3 sessões' }]}
        formatValue={count}
      />,
    );

    expect(screen.getByLabelText('Zona 1, Recuperação Ativa: 3 sessões')).toBeTruthy();
  });

  it('paints each bar with its theme token', async () => {
    await render(<BarList rows={rows} formatValue={count} />);

    expect(widthOf('z1').backgroundColor).toBe(palette.light.zone1);
    expect(widthOf('z2').backgroundColor).toBe(palette.light.zone2);
  });

  it('does not break when every value is 0 (the caller shows the empty state)', async () => {
    await render(<BarList rows={rows.map((row) => ({ ...row, value: 0 }))} formatValue={count} />);

    expect(widthOf('z1').width).toBe('0%');
  });
});
