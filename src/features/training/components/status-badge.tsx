import { StyleSheet, Text, View } from 'react-native';

import type { ExerciseStatus } from '@/features/training/domain/exercise-status';
import { skippedLabel } from '@/features/training/domain/skip';
import { useTheme } from '@/theme/use-theme';
import { fonts } from '@/theme/tokens';

export const STATUS_LABELS: Record<ExerciseStatus, string> = {
  not_done: 'Não concluído',
  pending: 'Pendente de envio',
  sending: 'Enviando…',
  saved: 'Salvo no servidor',
  attention: 'Precisa de atenção',
};

/**
 * The state of one exercise; only `saved` says "Salvo no servidor" (TRAIN-26). With `concluded` (the workout card) the
 * label says yes in green or no in gray (TOG-14, TOG-15) and the send state goes below. A refused record keeps its own.
 */
export function StatusBadge({
  status,
  concluded,
  skipped,
}: {
  status: ExerciseStatus;
  concluded?: boolean;
  /** The reason of a skipped exercise, empty without one (PART-10). */
  skipped?: string | null;
}) {
  const { colors, spacing, radius, typography } = useTheme();
  const tone: Record<ExerciseStatus, string> = {
    not_done: colors.textMuted,
    pending: colors.warning,
    sending: colors.link,
    saved: colors.success,
    attention: colors.danger,
  };
  const yesNo = concluded !== undefined && status !== 'attention';
  const left = yesNo && typeof skipped === 'string';
  const label = left ? skippedLabel(skipped) : !yesNo ? STATUS_LABELS[status] : concluded ? 'Concluído' : 'Não concluído';
  const color = !yesNo ? tone[status] : concluded && !left ? colors.success : colors.textMuted;
  const detail = yesNo && concluded && status !== 'not_done' ? STATUS_LABELS[status] : null;

  return (
    <View style={{ gap: spacing.xs }}>
      <View
        accessible
        accessibilityLabel={label}
        style={[
          styles.badge,
          { borderColor: color, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
        ]}>
        <Text style={[typography.caption, styles.label, { color }]}>{label}</Text>
      </View>
      {detail ? <Text style={[typography.caption, { color: colors.textMuted }]}>{detail}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderWidth: 1 },
  label: { fontFamily: fonts.textSemibold },
});
