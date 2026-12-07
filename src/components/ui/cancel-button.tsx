import { Pressable, StyleSheet, Text } from 'react-native';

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
      style={styles.cancel}>
      <Text style={[typography.body, { color: colors.textMuted }]}>Cancelar</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
