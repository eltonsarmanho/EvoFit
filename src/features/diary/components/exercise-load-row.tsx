import { StyleSheet, Text, View } from 'react-native';

import type { DayLoad } from '@/features/diary/use-day-detail';
import { StatusBadge } from '@/features/training/components/status-badge';
import { useTheme } from '@/theme/use-theme';
import { fonts } from '@/theme/tokens';

type ExerciseLoadRowProps = { name: string; category: string | null; load: DayLoad };

// Categories the trainer uses that name a kind of exercise, not a muscle.
const NOT_MUSCLES = /^(alongamento|mobilidade|aquecimento|condicionamento|cardio)$/i;

/** One exercise of the day with its registered or pending (device draft) load, or only its name (DIARY-16..19). */
export function ExerciseLoadRow({ name, category, load }: ExerciseLoadRowProps) {
  const { colors, spacing, typography } = useTheme();
  const muscle = category?.trim();
  const bodyweight = load.kind !== 'none' && load.kind !== 'unknown' && load.text === 'Peso corporal';
  const sets = load.kind === 'registered' || load.kind === 'pending' ? load.sets : null;

  return (
    <View style={[styles.row, { gap: spacing.xs, paddingVertical: spacing.sm }]}>
      <Text style={[typography.body, styles.name, { color: colors.text }]}>{name}</Text>
      {muscle ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {NOT_MUSCLES.test(muscle) ? `Tipo: ${muscle}` : `Músculo trabalhado: ${muscle}`}
        </Text>
      ) : null}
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
      {sets !== null ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{`${sets} séries`}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
  name: { fontFamily: fonts.textSemibold },
});
