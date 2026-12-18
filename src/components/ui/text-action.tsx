import { Pressable, StyleSheet, Text } from 'react-native';

import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** A quiet text action with the full touch target, in the link color (the dark theme's `primary` is too dim for text). */
export function TextAction({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { colors, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.action}>
      <Text style={[typography.body, { color: disabled ? colors.textMuted : colors.link, fontFamily: fonts.textSemibold }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
