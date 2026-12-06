import { Text, View } from 'react-native';

import type { ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type StackSegment = { key: string; label: string; value: number; color: keyof ThemeColors };
export type StackColumn = {
  key: string;
  /** Text under the column, such as the week start date. */
  label: string;
  total: number;
  /** Bottom to top, in the order given; zero segments are not drawn. */
  segments: StackSegment[];
};

type StackedBarsProps = {
  columns: StackColumn[];
  formatValue: (value: number) => string;
};

const AREA_HEIGHT = 140;
const MIN_COLUMN_HEIGHT = 4;
/** Most columns that keep a label and a total of their own; beyond that only every Nth column writes them. */
const MAX_LABELED = 6;
/** Keeps the line height of a label that is not written. */
const HIDDEN = '\u00A0';
/** Width of a label written beside its column when columns are thinned, wider than the column itself. */
const THIN_LABEL_WIDTH = 56;

/**
 * One column per week with its segments by zone, the total on top and a text legend (EVO-04, EVO-07). With
 * more than `MAX_LABELED` columns only every Nth writes its label and total, so none is cut short (EVO-18);
 * every column keeps its full text for the screen reader.
 */
export function StackedBars({ columns, formatValue }: StackedBarsProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const max = Math.max(0, ...columns.map((column) => column.total));
  const legend = new Map<string, StackSegment>();
  for (const column of columns) for (const segment of column.segments) legend.set(segment.label, segment);
  const legendItems = [...legend.values()].sort((a, b) => a.label.localeCompare(b.label));
  const step = Math.ceil(columns.length / MAX_LABELED);
  const thinned = step > 1;
  // A thinned label starts at its column and may be wider than it; a hidden one keeps the line so heights match.
  const textStyle = thinned ? { width: THIN_LABEL_WIDTH, alignSelf: 'flex-start' as const } : undefined;

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs }}>
        {columns.map((column, index) => {
          const written = index % step === 0;
          const height = max > 0 ? (column.total / max) * AREA_HEIGHT : 0;
          const parts = column.segments.map((segment) => `${segment.label}: ${formatValue(segment.value)}`);
          return (
            <View
              key={column.key}
              accessible
              accessibilityLabel={`${column.label}: ${formatValue(column.total)}${parts.length > 0 ? `. ${parts.join('; ')}` : ''}`}
              style={{ flex: 1, alignItems: 'center', gap: spacing.xs }}
            >
              <Text style={[typography.caption, { color: colors.text }, textStyle]} numberOfLines={1}>
                {written ? formatValue(column.total) : HIDDEN}
              </Text>
              <View
                testID={`stack-${column.key}`}
                style={{
                  alignSelf: 'stretch',
                  height,
                  minHeight: column.total > 0 ? MIN_COLUMN_HEIGHT : 0,
                  flexDirection: 'column-reverse',
                  borderRadius: radius.sm,
                  overflow: 'hidden',
                }}
              >
                {column.segments
                  .filter((segment) => segment.value > 0)
                  .map((segment) => (
                    <View
                      key={segment.key}
                      testID={`segment-${column.key}-${segment.key}`}
                      style={{ height: (segment.value / max) * AREA_HEIGHT, minHeight: 2, backgroundColor: colors[segment.color] }}
                    />
                  ))}
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }, textStyle]} numberOfLines={1}>
                {written ? column.label : HIDDEN}
              </Text>
            </View>
          );
        })}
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
