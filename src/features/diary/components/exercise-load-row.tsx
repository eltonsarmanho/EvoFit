import { StyleSheet, Text, View } from 'react-native';

import type { DayLoad } from '@/features/diary/use-day-detail';
import { StatusBadge } from '@/features/training/components/status-badge';
import { useTheme } from '@/theme/use-theme';

type ExerciseLoadRowProps = { name: string; load: DayLoad };

/** The load of one exercise of the day: registered, pending (device draft) or none (DIARY-16..19). */
export function ExerciseLoadRow({ name, load }: ExerciseLoadRowProps) {
  const { colors, spacing, typography } = useTheme();
  const bodyweight = load.kind !== 'none' && load.kind !== 'unknown' && load.text === 'Peso corporal';
  const sets = load.kind === 'registered' || load.kind === 'pending' ? load.sets : null;

  return (
    <View style={[styles.row, { gap: spacing.xs, paddingVertical: spacing.sm }]}>
      <Text style={[typography.body, styles.name, { color: colors.text }]}>{name}</Text>
      {load.kind === 'registered' ? (
        <Text style={[typography.body, { color: colors.text }]}>
          {bodyweight ? load.text : `Carga registrada: ${load.text}`}
        </Text>
      ) : null}
      {load.kind === 'pending' ? (
        <>
          <Text style={[typography.body, { color: colors.text }]}>{load.text}</Text>
          <StatusBadge status="pending" />
        </>
      ) : null}
      {load.kind === 'none' ? (
        <Text style={[typography.body, { color: colors.textMuted }]}>Sem carga registrada</Text>
      ) : null}
      {sets !== null ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{`${sets} séries`}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
  name: { fontWeight: '600' },
});
