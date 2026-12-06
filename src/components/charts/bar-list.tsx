import { Text, View } from 'react-native';

import type { ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type BarRow = {
  key: string;
  /** Always shown as text next to the bar, so the color is never the only cue (EVO-07). */
  label: string;
  value: number;
  /** Theme token of the bar. */
  color: keyof ThemeColors;
  /** Read in place of the row; defaults to `label: value`. */
  accessibilityLabel?: string;
};

type BarListProps = {
  rows: BarRow[];
  formatValue: (value: number) => string;
};

const BAR_HEIGHT = 16;
/** A value above 0 always gets a visible bar. */
const MIN_BAR_WIDTH = 4;

/** One horizontal bar per row, as wide as its share of the largest value; a zero row keeps its label and value (EVO-03). */
export function BarList({ rows, formatValue }: BarListProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const max = Math.max(0, ...rows.map((row) => row.value));

  return (
    <View style={{ gap: spacing.sm }}>
      {rows.map((row) => {
        const percent = max > 0 ? (row.value / max) * 100 : 0;
        return (
          <View
            key={row.key}
            accessible
            accessibilityLabel={row.accessibilityLabel ?? `${row.label}: ${formatValue(row.value)}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
          >
            <Text style={[typography.caption, { color: colors.text, width: 56 }]}>{row.label}</Text>
            <View style={{ flex: 1, height: BAR_HEIGHT, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted }}>
              <View
                testID={`bar-${row.key}`}
                style={{
                  width: `${percent}%`,
                  minWidth: row.value > 0 ? MIN_BAR_WIDTH : 0,
                  height: BAR_HEIGHT,
                  borderRadius: radius.sm,
                  backgroundColor: colors[row.color],
                }}
              />
            </View>
            <Text style={[typography.caption, { color: colors.text, minWidth: 32, textAlign: 'right' }]}>
              {formatValue(row.value)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
