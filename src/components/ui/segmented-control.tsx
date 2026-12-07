import { Pressable, StyleSheet, Text, View } from 'react-native';

import { minTouch } from '@/theme/tokens';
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
};

/** A row of exclusive choices (`tab` role, 44 pt targets), the same look as the Diário mode switch. */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  disabled = false,
}: SegmentedControlProps<T>) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <View accessibilityRole="tablist" style={[styles.row, { gap: spacing.sm }]}>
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
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: minTouch,
  },
});
