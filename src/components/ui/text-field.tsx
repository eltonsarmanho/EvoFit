import type { ComponentRef, ReactNode, Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/** What a ref to the field's input points to (use `createRef<TextFieldRef>()` or `useRef<TextFieldRef>(null)`). */
export type TextFieldRef = ComponentRef<typeof TextInput>;

type TextFieldProps = Omit<TextInputProps, 'accessibilityLabel' | 'style'> & {
  label: string;
  /** Message shown below the field; nothing is rendered without it. */
  error?: string | null;
  /** Element at the right edge of the field (e.g. a password visibility toggle with its own label). */
  right?: ReactNode;
  ref?: Ref<TextFieldRef>;
};

export function TextField({ label, error, right, ref, ...inputProps }: TextFieldProps) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
      <View
        style={[
          styles.row,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.borderStrong,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            gap: spacing.sm,
          },
        ]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? undefined}
          placeholderTextColor={colors.textMuted}
          {...inputProps}
          style={[typography.body, styles.input, { color: colors.text, paddingVertical: spacing.md }]}
        />
        {right}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  input: { flex: 1 },
});
