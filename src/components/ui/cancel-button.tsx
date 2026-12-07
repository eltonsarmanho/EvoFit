import { Pressable, StyleSheet, Text } from 'react-native';

import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** The quiet way out of a form, below its main action. */
export function CancelButton({ onPress, disabled = false }: { onPress: () => void; disabled?: boolean }) {
  const { colors, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Cancelar"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[styles.cancel, { opacity: disabled ? 0.4 : 1 }]}>
      <Text style={[typography.body, { color: colors.textMuted }]}>Cancelar</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cancel: { minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
