import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ExerciseProgressList } from '@/features/diary/components/exercise-progress-list';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { TrainingField } from '@/features/diary/components/training-field';
import { doneCount, doneDates } from '@/features/diary/domain/done-dates';
import { useProgression } from '@/features/diary/use-progression';
import { formatBrDate } from '@/features/training/domain/dates';
import { useLocalConcludedCounts, useLocalConcludedDates } from '@/features/training/use-local-concluded-dates';
import type { CycleTraining, CycleTrainings } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

type ProgressionListProps = {
  cycles: CycleTrainings;
  /** A new value reads the sessions again (pull to refresh). */
  refresh?: number;
};

/**
 * One field with the trainings of the active cycles and, for the chosen one, the concluded count and the loads of its
 * sessions (DIARY-28..34, CRG-01..05). Only the chosen training is read.
 */
export function ProgressionList({ cycles, refresh = 0 }: ProgressionListProps) {
  const { colors, spacing, typography } = useTheme();
  const local = useLocalConcludedCounts();
  const onDevice = useLocalConcludedDates();
  const [chosen, setChosen] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const message = (text: string) => (
    <Text style={[typography.body, styles.centered, { color: colors.text }]}>{text}</Text>
  );

  if (cycles.length === 0) return message('Nenhum ciclo ativo.');
  if (doneDates(cycles, local) === null) return message('Disponível depois da atualização do servidor.');

  // The free workout has no loads to compare (FREE-16).
  const choices = cycles.flatMap((cycle) =>
    cycle.trainings
      .filter((training) => !training.free)
      .map((training) => ({ key: `${cycle.cycle_id}-${training.template_id}`, cycle, training })),
  );
  if (choices.length === 0) return message('Nenhum treino com cargas neste ciclo.');

  // An unfinished session counts as not concluded, but the loads registered in it are shown.
  const recordedOf = (training: CycleTraining) =>
    (training.scheduled_dates ?? [])
      .filter((entry) => entry.has_executions || onDevice.has(entry.date))
      .map((entry) => entry.date);
  // It opens on the first training that has something to compare.
  const current =
    choices.find((choice) => choice.key === chosen) ?? choices.find((choice) => recordedOf(choice.training).length > 0) ?? choices[0];
  const { cycle, training } = current;
  const recorded = recordedOf(training);

  // The cycle tells trainings apart only when there is more than one (CRG-05).
  const cycleOf = (choice: (typeof choices)[number]) => (cycles.length > 1 ? choice.cycle.cycle_name : null);
  const shortDate = (iso: string) => formatBrDate(iso).slice(0, 5);
  const caption = `Do começo do ciclo até agora · ${doneCount(training, local)} de ${training.scheduled_count} treinos feitos · ${shortDate(cycle.start_date)} a ${shortDate(cycle.end_date)}`;

  return (
    <View style={{ gap: spacing.md }}>
      <TrainingField
        choices={choices.map((choice) => ({ key: choice.key, name: choice.training.name, cycleName: cycleOf(choice) }))}
        current={current.key}
        onChoose={setChosen}
      />
      {recorded.length === 0 ? (
        <>
          <ExerciseProgressList exercises={[]} caption={caption} />
          <Text style={[typography.body, { color: colors.textMuted }]}>Nenhuma carga registrada neste ciclo ainda.</Text>
        </>
      ) : (
        <Sessions
          key={`${current.key}-${attempt}-${refresh}`}
          dates={recorded}
          caption={caption}
          onReload={() => setAttempt((previous) => previous + 1)}
        />
      )}
    </View>
  );
}

/** Mounted only for the chosen training, so only its recorded dates are loaded (DIARY-31); a new `key` reloads all. */
function Sessions({ dates, caption, onReload }: { dates: string[]; caption: string; onReload: () => void }) {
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
      <ExerciseProgressList exercises={progression.exercises} caption={caption} />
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
  loading: { flexDirection: 'row', alignItems: 'center' },
});
