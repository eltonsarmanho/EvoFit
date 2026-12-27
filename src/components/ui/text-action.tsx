import { Pressable, StyleSheet, Text } from 'react-native';

import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** A quiet text action with the full touch target, in the link color (the dark theme's `primary` is too dim for text). */
export function TextAction({
  label,
  onPress,
  disabled = false,
  role = 'link',
  hint,
  framed = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** `button` for something that changes data rather than opening something. */
  role?: 'link' | 'button';
  hint?: string;
  /** A button that reads as one: outline and fill, in the text color (WUI-05). */
  framed?: boolean;
}) {
  const { colors, spacing, radius, typography } = useTheme();
  const color = framed ? colors.text : disabled ? colors.textMuted : colors.link;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.action,
        framed && [
          styles.framed,
          { borderColor: colors.text, backgroundColor: colors.background, borderRadius: radius.md, paddingHorizontal: spacing.md, opacity: disabled ? 0.4 : 1 },
        ],
      ]}>
      <Text style={[typography.body, { color, fontFamily: fonts.textSemibold }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  framed: { borderWidth: 2, minWidth: 64 },
});
