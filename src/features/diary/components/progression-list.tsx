import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ExerciseProgressList } from '@/features/diary/components/exercise-progress-list';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { doneCount, doneDates, type LocalCounts } from '@/features/diary/domain/done-dates';
import { useProgression } from '@/features/diary/use-progression';
import { formatBrDate } from '@/features/training/domain/dates';
import { useLocalConcludedCounts, useLocalConcludedDates } from '@/features/training/use-local-concluded-dates';
import type { CycleTraining, CycleTrainings } from '@/services/endpoints/diary';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type ProgressionListProps = { cycles: CycleTrainings };

/** Active cycles with, per training, the concluded count and the loads of its concluded sessions (DIARY-28..34). */
export function ProgressionList({ cycles }: ProgressionListProps) {
  const { colors, spacing, typography } = useTheme();
  const local = useLocalConcludedCounts();
  const message = (text: string) => (
    <Text style={[typography.body, styles.centered, { color: colors.text }]}>{text}</Text>
  );

  if (cycles.length === 0) return message('Nenhum ciclo ativo.');
  if (doneDates(cycles, local) === null) return message('Disponível depois da atualização do servidor.');

  return (
    <View style={{ gap: spacing.xl }}>
      {cycles.map((cycle) => (
        <View key={cycle.cycle_id} style={{ gap: spacing.md }}>
          <View style={{ gap: spacing.xs }}>
            <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
              {cycle.cycle_name}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {`${formatBrDate(cycle.start_date)} a ${formatBrDate(cycle.end_date)}`}
            </Text>
          </View>
          {/* The free workout has no loads to compare (FREE-16). */}
          {cycle.trainings.filter((training) => !training.free).map((training) => (
            <TrainingProgression key={training.template_id} training={training} local={local} />
          ))}
        </View>
      ))}
    </View>
  );
}

function TrainingProgression({ training, local }: { training: CycleTraining; local: LocalCounts }) {
  const onDevice = useLocalConcludedDates();
  const { colors, spacing, radius, typography } = useTheme();
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const label = `${training.name} — ${doneCount(training, local)} de ${training.scheduled_count} concluídos`;
  // An unfinished session counts as not concluded, but the loads registered in it are shown.
  const recorded = (training.scheduled_dates ?? [])
    .filter((entry) => entry.has_executions || onDevice.has(entry.date))
    .map((entry) => entry.date);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.md },
      ]}>
      {recorded.length === 0 ? (
        <>
          <Text style={[typography.body, styles.title, { color: colors.text }]}>{label}</Text>
          <Text style={[typography.body, { color: colors.textMuted }]}>Nenhuma carga registrada neste ciclo ainda.</Text>
        </>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((previous) => !previous)}
            style={{ minHeight: minTouch, justifyContent: 'center' }}>
            <Text style={[typography.body, styles.title, { color: colors.text }]}>{label}</Text>
          </Pressable>
          {open ? (
            <Sessions key={attempt} dates={recorded} onReload={() => setAttempt((previous) => previous + 1)} />
          ) : null}
        </>
      )}
    </View>
  );
}

/** Mounted only when the training is open, so only then are its recorded dates loaded (DIARY-31); a new `key` reloads all. */
function Sessions({ dates, onReload }: { dates: string[]; onReload: () => void }) {
  const { colors, spacing, typography } = useTheme();
  const progression = useProgression(dates);
  const failedCount = progression.failed.length;
  const stale = progression.source === 'cache' && !progression.loading;

  return (
    <View style={{ gap: spacing.md }}>
      {stale ? (
        <StaleLabel fetchedAt={progression.fetchedAt} onRetry={onReload} />
      ) : null}
      {progression.loading ? (
        <View style={[styles.loading, { gap: spacing.sm }]}>
          <ActivityIndicator testID="progression-loading" color={colors.primary} />
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {`Carregando sessão ${Math.min(progression.done + 1, progression.total)} de ${progression.total}`}
          </Text>
        </View>
      ) : null}
      <ExerciseProgressList exercises={progression.exercises} />
      {failedCount > 0 ? (
        <View style={{ gap: spacing.md }}>
          <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
            {failedCount === 1 ? 'Não foi possível carregar 1 sessão.' : `Não foi possível carregar ${failedCount} sessões.`}
          </Text>
          <Text style={[typography.body, { color: colors.textMuted }]}>A comparação pode estar incompleta.</Text>
          {stale ? null : <Button label="Tentar de novo" onPress={progression.retryFailed} />}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  card: { borderWidth: 1 },
  title: { fontFamily: fonts.textSemibold },
  loading: { flexDirection: 'row', alignItems: 'center' },
});
