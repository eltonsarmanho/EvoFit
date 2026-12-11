import { ScrollView, Text, View } from 'react-native';

import { FREE_HINT } from '@/features/free-training/domain';
import { formatBrDate } from '@/features/training/domain/dates';
import { describePlan, planLabel } from '@/features/training/domain/structure';
import type { Cycle, CycleTraining } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';
import { fonts } from '@/theme/tokens';

type TrainingDetailProps = {
  cycle: Cycle;
  training: CycleTraining;
};

/**
 * The structure of one training: what it has, in order, and nothing to schedule (SCHD-01 to SCHD-06). Scheduling
 * lives in the diary. The name is not repeated here: the route shows it in the native bar (NAV-14, NAV-18).
 */
export function TrainingDetail({ cycle, training }: TrainingDetailProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const muted = [typography.body, { color: colors.textMuted }];
  const { exercises } = training;

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
      <View style={{ gap: spacing.sm }}>
        <Text style={muted}>{training.free ? FREE_HINT : `Nível ${training.level}`}</Text>
        {training.frequency ? <Text style={muted}>{training.frequency}</Text> : null}
        <Text style={muted}>{`Ciclo ${cycle.cycle_name}: ${formatBrDate(cycle.start_date)} a ${formatBrDate(cycle.end_date)}`}</Text>
      </View>

      {training.free ? null : (
        <View style={{ gap: spacing.md }}>
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            Exercícios
          </Text>
          {exercises === undefined ? (
            <Text style={muted}>Disponível depois da atualização do servidor.</Text>
          ) : exercises.length === 0 ? (
            <Text style={muted}>Este treino ainda não tem exercícios.</Text>
          ) : (
            exercises.map((exercise, index) => {
              const plan = describePlan(exercise);
              const group = exercise.category?.trim();
              return (
                <View
                  key={`${index}:${exercise.exercise_name}`}
                  accessible
                  accessibilityLabel={planLabel(exercise)}
                  style={{
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    gap: spacing.xs,
                  }}>
                  <Text style={[typography.body, { color: colors.text, fontFamily: fonts.textSemibold }]}>{exercise.exercise_name}</Text>
                  {group ? <Text style={[typography.caption, { color: colors.textMuted }]}>{group}</Text> : null}
                  {plan ? <Text style={[typography.body, { color: colors.text }]}>{plan}</Text> : null}
                </View>
              );
            })
          )}
        </View>
      )}
    </ScrollView>
  );
}
