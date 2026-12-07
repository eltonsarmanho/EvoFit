import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';
import { processColor } from 'react-native';

import { LineChart, type LineSeries } from '@/components/charts/line-chart';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import { palette } from '@/theme/tokens';

const aguda: LineSeries = {
  name: 'Carga aguda',
  color: 'primary',
  points: [
    { x: '2026-12-01', y: 2.5 },
    { x: '2026-12-03', y: 12.25 },
    { x: '2026-12-05', y: 8 },
  ],
};
const cronica: LineSeries = {
  name: 'Carga crônica',
  color: 'primaryAccent',
  points: [
    { x: '2026-12-01', y: 4 },
    { x: '2026-12-05', y: 5.5 },
  ],
};

const lines = () => screen.queryAllByTestId(/^line-/);
const points = (name?: string) => screen.queryAllByTestId(name ? `point-${name}` : /^point-/);
/** Text of the SVG labels with this test id (the host `RNSVGText` keeps it in its text span). */
const labels = (testID: string) =>
  screen.getAllByTestId(testID).map((node) => (node.children[0] as unknown as { props: { content: string } }).props.content);
const colorOf = (token: keyof typeof palette.light) => ({ type: 0, payload: processColor(palette.light[token]) });

function chart(series: LineSeries[], extra: Partial<React.ComponentProps<typeof LineChart>> = {}) {
  return render(
    <LineChart
      series={series}
      accessibilityLabel="Resumo do gráfico"
      formatValue={(value) => formatNumber(value, 0)}
      formatDate={formatDate}
      {...extra}
    />,
  );
}

describe('LineChart', () => {
  it('draws one series: a line, a point per value and the text legend (EVO-02, EVO-07)', async () => {
    await chart([aguda]);

    expect(lines()).toHaveLength(1);
    expect(points()).toHaveLength(3);
    expect(screen.getByText('Carga aguda')).toBeTruthy();
  });

  it('draws two series with a legend entry each, the second dashed', async () => {
    await chart([aguda, cronica]);

    expect(lines()).toHaveLength(2);
    expect(screen.getByTestId('line-Carga aguda').props.strokeDasharray).toBeUndefined();
    expect(screen.getByTestId('line-Carga crônica').props.strokeDasharray).toEqual(['6', '4']);
    expect(points()).toHaveLength(5);
    expect(screen.getByText('Carga aguda')).toBeTruthy();
    expect(screen.getByText('Carga crônica')).toBeTruthy();
  });

  it('exposes the summary as an image for the screen reader (EVO-07)', async () => {
    await chart([aguda]);

    const image = screen.getByLabelText('Resumo do gráfico');
    expect(image.props.accessibilityRole).toBe('image');
    expect(image.props.accessible).toBe(true);
  });

  it('draws a single point without a line (edge case)', async () => {
    await chart([{ name: 'Peso', color: 'primary', points: [{ x: '2026-12-01', y: 72 }] }]);

    expect(lines()).toHaveLength(0);
    expect(points()).toHaveLength(1);
    expect(screen.getByText('Peso')).toBeTruthy();
  });

  it('leaves out a point whose date cannot be read instead of throwing', async () => {
    await chart([{ name: 'Peso', color: 'primary', points: [{ x: 'abc', y: 1 }, { x: '2026-12-01', y: 72 }, { x: '2026-12-02', y: 73 }] }]);

    expect(points()).toHaveLength(2);
    expect(labels('x-label')).toEqual(['01/12', '02/12']);
  });

  it('labels the first and last date and the axis values in the given format', async () => {
    await chart([aguda]);

    expect(labels('x-label')).toEqual(['01/12', '05/12']);
    expect(labels('y-label')).toEqual(['0', '5', '10', '15']);
  });

  it('writes the unit above the value axis when given, and nothing when not (ECL-01)', async () => {
    await chart([aguda], { unit: 'pontos de esforço' });
    expect(labels('y-unit')).toEqual(['pontos de esforço']);
  });

  it('has no unit label without a unit', async () => {
    await chart([aguda]);
    expect(screen.queryByTestId('y-unit')).toBeNull();
  });

  it('integerAxis gives three whole-number marks starting at 0, with no repeated text (ECL-01)', async () => {
    await chart([aguda, cronica], { integerAxis: true, includeZero: true, unit: 'pontos de esforço' });
    expect(labels('y-label')).toEqual(['0', '10', '20']);
  });

  it('integerAxis keeps small values apart: 0 to 0.4 reads 0, 1 and 2, never 0, 0 and 1', async () => {
    await chart([{ name: 'Carga', color: 'primary', points: [{ x: '2026-12-01', y: 0.2 }, { x: '2026-12-02', y: 0.4 }] }], {
      integerAxis: true,
      includeZero: true,
    });
    expect(labels('y-label')).toEqual(['0', '1', '2']);
  });

  it('paints lines and legend with the theme tokens', async () => {
    await chart([aguda, cronica]);

    expect(screen.getByTestId('line-Carga aguda').props.stroke).toEqual(colorOf('primary'));
    expect(screen.getByTestId('line-Carga crônica').props.stroke).toEqual(colorOf('primaryAccent'));
    expect(points('Carga aguda')[0].props.fill).toEqual(colorOf('primary'));
  });

  it('includeZero starts the value axis at 0', async () => {
    await chart([{ name: 'Carga', color: 'primary', points: [{ x: '2026-12-01', y: 40 }, { x: '2026-12-02', y: 48 }] }], {
      includeZero: true,
    });
    expect(labels('y-label')[0]).toBe('0');
  });

  it('renders nothing without points', async () => {
    await chart([{ name: 'Peso', color: 'primary', points: [] }]);
    expect(screen.queryByLabelText('Resumo do gráfico')).toBeNull();
  });

  it('takes colors from the theme tokens: no literal color in the sources (EVO-21)', () => {
    for (const file of ['line-chart.tsx', 'scale.ts']) {
      const source = fs.readFileSync(path.join(__dirname, '../../src/components/charts', file), 'utf8');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/(rgb|hsl)a?\(/);
      expect(source).not.toMatch(/['"](white|black|red|green|blue|gray|grey|orange|yellow|purple|transparent)['"]/i);
    }
    expect(fs.readFileSync(path.join(__dirname, '../../src/components/charts/line-chart.tsx'), 'utf8')).toContain('useTheme');
  });
});
