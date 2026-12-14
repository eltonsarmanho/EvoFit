import { useState } from 'react';
import { View, Text, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { fonts, type ThemeColors } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

import { dayNumber, integerTicks, niceScale, scaleLinear } from './scale';

export type LineSeries = {
  /** Shown in the text legend, so the lines never depend on color alone (EVO-07). */
  name: string;
  /** Theme token of the line. */
  color: keyof ThemeColors;
  /** `x` is a `YYYY-MM-DD` date, in any order. */
  points: { x: string; y: number }[];
};

type LineChartProps = {
  /** One or two series sharing the same axes. */
  series: LineSeries[];
  /** Summary read by the screen reader in place of the drawing (EVO-07). */
  accessibilityLabel: string;
  formatValue: (value: number) => string;
  /** Label of the first and last date under the chart. */
  formatDate: (iso: string) => string;
  /** Starts the value axis at 0 (loads); weight and measures leave it out. */
  includeZero?: boolean;
  /** Three whole-number marks from 0 (points of effort, never negative); the default marks may have decimals. */
  integerAxis?: boolean;
  /** What the axis measures, written above it (ECL-01). */
  unit?: string;
  height?: number;
  /** First and last date of the axis, when it is shared with another chart; the data's own period without it. */
  domain?: [string, string];
};

const DEFAULT_WIDTH = 320;
const PAD = { top: 12, right: 12, bottom: 28, left: 48 };
/** The drawn texts grow with the system font up to here, as in the bar chart. */
const MAX_FONT_SCALE = 1.5;

/** Line chart drawn with `react-native-svg`: a point per value, a line only from two points on (EVO-02, EVO-08). */
export function LineChart({
  series: given,
  accessibilityLabel,
  formatValue,
  formatDate,
  includeZero = false,
  integerAxis = false,
  unit,
  height = 200,
  domain,
}: LineChartProps) {
  const { colors, spacing, typography } = useTheme();
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const scale = Math.min(MAX_FONT_SCALE, Math.max(1, useFontScale()));
  const onLayout = (event: LayoutChangeEvent) =>
    setWidth(Math.round(event.nativeEvent.layout.width) || DEFAULT_WIDTH);

  // A point whose date cannot be read has no place on the axis: it is left out instead of breaking the screen.
  const series = given.map((s) => ({ ...s, points: s.points.filter((p) => Number.isFinite(dayNumber(p.x))) }));
  const all = series.flatMap((s) => s.points);
  if (all.length === 0) return null;
  const days = (domain ?? all.map((p) => p.x)).map(dayNumber);
  const firstDay = Math.min(...days);
  const lastDay = Math.max(...days);
  const values = all.map((p) => p.y);
  const low = includeZero ? Math.min(0, ...values) : Math.min(...values);
  const axis = integerAxis ? integerTicks(Math.max(...values)) : niceScale(low, Math.max(...values));
  const labelSize = typography.caption.fontSize * scale;
  const left = PAD.left * scale;
  const right = width - PAD.right;
  // The unit takes a line above the first mark.
  const top = PAD.top + (unit ? labelSize + 4 : 0);
  const bottom = height - PAD.bottom * scale;
  const x = (iso: string) => scaleLinear(dayNumber(iso), firstDay, lastDay, left, right);
  const y = (value: number) => scaleLinear(value, axis.min, axis.max, bottom, top);
  const dates = domain ?? all.map((p) => p.x);
  const first = dates.find((date) => dayNumber(date) === firstDay)!;
  const last = dates.find((date) => dayNumber(date) === lastDay)!;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      onLayout={onLayout}
      style={{ gap: spacing.sm }}
    >
      <Svg width={width} height={height}>
        {unit ? (
          <SvgText testID="y-unit" x={0} y={labelSize} fontSize={labelSize} fontFamily={fonts.textMedium} fill={colors.textMuted} textAnchor="start">
            {unit}
          </SvgText>
        ) : null}
        {axis.ticks.map((tick) => (
          <G key={`tick-${tick}`}>
            <Line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke={colors.border} strokeWidth={1} />
            <SvgText testID="y-label" x={left - 6} y={y(tick) + labelSize / 3} fontSize={labelSize} fontFamily={fonts.textMedium} fill={colors.textMuted} textAnchor="end">
              {formatValue(tick)}
            </SvgText>
          </G>
        ))}
        <SvgText testID="x-label" x={left} y={height - 8} fontSize={labelSize} fontFamily={fonts.textMedium} fill={colors.textMuted} textAnchor="start">
          {formatDate(first)}
        </SvgText>
        {lastDay !== firstDay && (
          <SvgText testID="x-label" x={right} y={height - 8} fontSize={labelSize} fontFamily={fonts.textMedium} fill={colors.textMuted} textAnchor="end">
            {formatDate(last)}
          </SvgText>
        )}
        {series.map((s, index) => {
          const sorted = [...s.points].sort((a, b) => dayNumber(a.x) - dayNumber(b.x));
          return (
            <G key={s.name}>
              {sorted.length >= 2 && (
                <Polyline
                  testID={`line-${s.name}`}
                  points={sorted.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')}
                  fill="none"
                  stroke={colors[s.color]}
                  strokeWidth={2}
                  strokeDasharray={index === 1 ? '6 4' : undefined}
                />
              )}
              {sorted.map((p, i) => (
                <Circle key={i} testID={`point-${s.name}`} cx={x(p.x)} cy={y(p.y)} r={sorted.length > 60 ? 1.5 : 3} fill={colors[s.color]} />
              ))}
            </G>
          );
        })}
      </Svg>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {series.map((s, index) => (
          <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            {/* The legend repeats the stroke, so the lines are told apart without color. */}
            <Svg width={24} height={12}>
              <Line
                testID={`legend-${s.name}`}
                x1={0}
                x2={24}
                y1={6}
                y2={6}
                stroke={colors[s.color]}
                strokeWidth={3}
                strokeDasharray={index === 1 ? '6 4' : undefined}
              />
            </Svg>
            <Text style={[typography.caption, { color: colors.text }]}>{s.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
