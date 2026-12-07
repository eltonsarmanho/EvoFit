import { useState } from 'react';
import { PixelRatio, Pressable, Text, View, type LayoutChangeEvent } from 'react-native';

import type { ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { integerTicks } from './scale';

export type StackSegment = { key: string; label: string; value: number; color: keyof ThemeColors };
export type StackColumn = {
  key: string;
  /** Under the column, below the axis caption: the week start date (ECL-05). */
  label: string;
  total: number;
  /** Read in place of the column: the full term, the value and its unit (ECL-07). */
  accessibilityLabel: string;
  /** Bottom to top, in the order given; zero segments are not drawn. */
  segments: StackSegment[];
};

type StackedBarsProps = {
  columns: StackColumn[];
  /** Text of the axis marks. */
  formatValue: (value: number) => string;
  /** What the axis measures, written above it (ECL-05). */
  unit: string;
  /** First line of each date under the axis, such as `semana de` (ECL-05). */
  axisCaption: string;
  /** Index of the selected column; it is drawn with an outline and a filled background, not only a color (ECL-06). */
  selectedIndex?: number;
  onSelect?: (index: number) => void;
};

const AREA_HEIGHT = 140;
const MIN_COLUMN_HEIGHT = 4;
const AXIS_WIDTH = 40;
const DEFAULT_PLOT_WIDTH = 240;
/** Width a date label needs (`semana de`), before the font scale. */
const LABEL_WIDTH = 64;
/** Axis texts grow with Dynamic Type up to this; the exact values stay in full-size text and in the labels. */
const MAX_FONT_SCALE = 1.5;
/** Columns above this get a thinner gap so 14 weeks still fit. */
const MANY_COLUMNS = 8;

/**
 * One column per week with its segments by zone, a value axis with three whole-number marks and its unit, and the
 * week start under the columns (ECL-05). No number is written over a bar: the dates are thinned by the width they
 * need, so none overlaps or is cut at 7, 30 or 90 days. A column is a button that selects the week (ECL-06); every
 * column keeps its full text for the screen reader (ECL-07).
 */
export function StackedBars({ columns, formatValue, unit, axisCaption, selectedIndex, onSelect }: StackedBarsProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const [plotWidth, setPlotWidth] = useState(DEFAULT_PLOT_WIDTH);
  const onLayout = (event: LayoutChangeEvent) =>
    setPlotWidth(Math.round(event.nativeEvent.layout.width) || DEFAULT_PLOT_WIDTH);

  const max = Math.max(0, ...columns.map((column) => column.total));
  const axis = integerTicks(max);
  const legend = new Map<string, StackSegment>();
  for (const column of columns) for (const segment of column.segments) legend.set(segment.label, segment);
  const legendItems = [...legend.values()].sort((a, b) => a.label.localeCompare(b.label));

  const gap = columns.length > MANY_COLUMNS ? 2 : spacing.xs;
  const pitch = (plotWidth + gap) / Math.max(1, columns.length);
  const fontScale = Math.min(MAX_FONT_SCALE, Math.max(1, PixelRatio.getFontScale()));
  const labelWidth = LABEL_WIDTH * fontScale;
  const axisHeight = Math.ceil(typography.caption.fontSize * 2.6 * fontScale);
  const step = Math.max(1, Math.ceil((labelWidth + gap) / pitch));
  const written = columns.flatMap((_, index) =>
    index % step === 0 && index * pitch + labelWidth <= plotWidth ? [index] : [],
  );
  const y = (value: number) => AREA_HEIGHT - (value / axis.max) * AREA_HEIGHT;

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.sm }}>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{unit}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          {/* The marks of the axis would be read loose: the chart has its own text alternative. */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ width: AXIS_WIDTH * fontScale, height: AREA_HEIGHT }}>
            {axis.ticks.map((tick) => (
              <Text
                key={tick}
                testID="y-label"
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[
                  typography.caption,
                  { color: colors.textMuted, position: 'absolute', right: 0, top: y(tick) - (typography.caption.fontSize * fontScale) / 2 - 2 },
                ]}
              >
                {formatValue(tick)}
              </Text>
            ))}
          </View>
          <View style={{ flex: 1 }} onLayout={onLayout}>
            <View style={{ height: AREA_HEIGHT }}>
              {axis.ticks.map((tick) => (
                <View
                  key={tick}
                  style={{ position: 'absolute', left: 0, right: 0, top: y(tick), height: 1, backgroundColor: colors.border }}
                />
              ))}
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: AREA_HEIGHT, gap }}>
                {columns.map((column, index) => {
                  const selected = index === selectedIndex;
                  const height = max > 0 ? (column.total / axis.max) * AREA_HEIGHT : 0;
                  return (
                    <Pressable
                      key={column.key}
                      testID={`column-${column.key}`}
                      accessibilityRole="button"
                      accessibilityLabel={column.accessibilityLabel}
                      accessibilityState={{ selected }}
                      disabled={!onSelect}
                      onPress={() => onSelect?.(index)}
                      style={{
                        flex: 1,
                        height: AREA_HEIGHT,
                        justifyContent: 'flex-end',
                        borderRadius: radius.sm,
                        backgroundColor: selected ? colors.surfaceMuted : undefined,
                        outlineWidth: selected ? 2 : 0,
                        outlineColor: colors.text,
                        outlineStyle: 'solid',
                      }}
                    >
                      <View
                        testID={`stack-${column.key}`}
                        style={{
                          height,
                          minHeight: column.total > 0 ? MIN_COLUMN_HEIGHT : 0,
                          flexDirection: 'column-reverse',
                          borderRadius: radius.sm,
                          overflow: 'hidden',
                        }}
                      >
                        {column.segments
                          .filter((segment) => segment.value > 0)
                          .map((segment, position, drawn) => {
                            const size = (segment.value / axis.max) * AREA_HEIGHT;
                            return (
                              <View
                                key={segment.key}
                                testID={`segment-${column.key}-${segment.key}`}
                                style={{
                                  height: size,
                                  minHeight: 2,
                                  backgroundColor: colors[segment.color],
                                  // A gap to the segment above, except where it would erase a thin one.
                                  borderTopWidth: position < drawn.length - 1 && size > 4 ? 2 : 0,
                                  borderTopColor: colors.surface,
                                }}
                              />
                            );
                          })}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ height: axisHeight, marginTop: spacing.xs }}
            >
              {written.map((index) => (
                <View
                  key={columns[index].key}
                  testID={`x-label-${columns[index].key}`}
                  style={{ position: 'absolute', top: 0, left: index * pitch, width: labelWidth }}
                >
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[typography.caption, { color: colors.textMuted }]}>
                    {axisCaption}
                  </Text>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[typography.caption, { color: colors.textMuted }]}>
                    {columns[index].label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {legendItems.map((item) => (
          <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors[item.color] }} />
            <Text style={[typography.caption, { color: colors.text }]}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
