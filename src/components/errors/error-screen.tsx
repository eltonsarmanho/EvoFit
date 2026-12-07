import type { ErrorBoundaryProps } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/ui/button';
import { useAnnounce } from '@/components/ui/status-message';
import { useTheme } from '@/theme/use-theme';

export const ERROR_TITLE = 'Algo deu errado.';

/**
 * What a screen that failed unexpectedly becomes (HARD-04). It only offers to render again: drafts and the
 * send queue live in SQLite and are not touched. The error is not shown or logged, as it may carry data.
 */
export function ErrorScreen({ retry }: ErrorBoundaryProps) {
  const { colors, spacing, typography } = useTheme();
  useAnnounce(ERROR_TITLE);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { padding: spacing.xl, gap: spacing.lg }]}>
      <Text accessibilityRole="header" style={[typography.heading, styles.text, { color: colors.text }]}>
        {ERROR_TITLE}
      </Text>
      <Text style={[typography.body, styles.text, { color: colors.textMuted }]}>
        Seus registros continuam guardados no aparelho.
      </Text>
      <Button label="Tentar de novo" onPress={() => void retry()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  text: { textAlign: 'center' },
});
