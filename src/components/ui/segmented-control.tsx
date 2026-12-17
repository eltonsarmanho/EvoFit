import { Pressable, StyleSheet, Text, View } from 'react-native';

import { largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

type Option<T extends string | number> = {
  id: T;
  label: string;
  accessibilityLabel?: string;
};

type SegmentedControlProps<T extends string | number> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (id: T) => void;
  disabled?: boolean;
  /** Two per row, for choices whose names would break in a single one. */
  grid?: boolean;
};

/** A row of exclusive choices (`tab` role, 44 pt targets), the same look as the Diário mode switch. */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  disabled = false,
  grid = false,
}: SegmentedControlProps<T>) {
  const { colors, spacing, radius, typography } = useTheme();
  // Stacked with a large font, so no word breaks in the middle.
  const large = useFontScale() >= largeText;

  return (
    <View accessibilityRole="tablist" style={[!large && styles.row, !large && grid && styles.grid, { gap: spacing.sm }]}>
      {options.map(({ id, label, accessibilityLabel }) => {
        const selected = value === id;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(id)}
            style={[
              styles.option,
              !large && styles.share,
              !large && grid && styles.half,
              {
                backgroundColor: selected ? colors.primary : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.sm,
                opacity: disabled ? 0.4 : 1,
              },
            ]}
          >
            <Text
              style={[
                typography.body,
                { color: selected ? colors.onPrimary : colors.text },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  share: { flex: 1 },
  grid: { flexWrap: 'wrap' },
  half: { flex: 0, flexGrow: 1, flexBasis: '45%' },
  option: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: minTouch,
  },
});
