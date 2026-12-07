import { StyleSheet, Text, View } from 'react-native';

import type { ExerciseStatus } from '@/features/training/domain/exercise-status';
import { useTheme } from '@/theme/use-theme';

export const STATUS_LABELS: Record<ExerciseStatus, string> = {
  not_done: 'Não concluído',
  pending: 'Pendente de envio',
  sending: 'Enviando…',
  saved: 'Salvo no servidor',
  attention: 'Precisa de atenção',
};

/** The state of one exercise (TRAIN-27); only `saved` says "Salvo no servidor" (TRAIN-26). */
export function StatusBadge({ status }: { status: ExerciseStatus }) {
  const { colors, spacing, radius, typography } = useTheme();
  const tone: Record<ExerciseStatus, string> = {
    not_done: colors.textMuted,
    pending: colors.warning,
    sending: colors.primary,
    saved: colors.success,
    attention: colors.danger,
  };
  const label = STATUS_LABELS[status];

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.badge,
        { borderColor: tone[status], borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
      ]}>
      <Text style={[typography.caption, styles.label, { color: tone[status] }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderWidth: 1 },
  label: { fontWeight: '600' },
});
