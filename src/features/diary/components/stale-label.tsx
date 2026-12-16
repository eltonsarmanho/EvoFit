import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { formatAge } from '@/features/training/domain/dates';
import { useTheme } from '@/theme/use-theme';

type StaleLabelProps = {
  /** When the stored copy was read from the server (epoch ms). */
  fetchedAt: number;
  onRetry: () => void;
  /** `secondary` where the screen already has its own primary action. */
  retryVariant?: 'secondary';
};

/** "Atualizado há <tempo>" and "Tentar de novo" for data read from the stored copy (DIARY-36). */
export function StaleLabel({ fetchedAt, onRetry, retryVariant }: StaleLabelProps) {
  const { colors, spacing, typography } = useTheme();
  // Read once per mount: the age is a coarse label, and a render must stay pure.
  const [mountedAt] = useState(() => Date.now());
  const label = `Atualizado há ${formatAge(mountedAt - fetchedAt)}`;

  return (
    <View style={[styles.column, { gap: spacing.md }]}>
      <Text accessibilityLabel={label} style={[typography.caption, { color: colors.textMuted }]}>
        {label}
      </Text>
      <Button label="Tentar de novo" onPress={onRetry} variant={retryVariant} />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch' },
});
