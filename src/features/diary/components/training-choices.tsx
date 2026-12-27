import { ChevronRight } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { ScheduleChoice } from '@/features/diary/use-day-scheduling';
import { useTrainingLine } from '@/features/diary/use-training-line';
import type { Cycle } from '@/services/endpoints/diary';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const NO_TRAININGS_MESSAGE = 'Nenhum treino neste ciclo. Fale com seu treinador.';

type TrainingChoicesProps = {
  cycles: Cycle[];
  /** The one being scheduled, or that was refused. */
  selected: ScheduleChoice | null;
  busy: boolean;
  /** No connection, or a list that may be old: nothing can be chosen (UXS-17). */
  disabled: boolean;
  /** What a tap does, for the screen reader. */
  hint: string;
  onPick: (choice: ScheduleChoice) => void;
};

/** The trainings of the cycles that cover a day: one tap on one is the choice (UXS-15, UXS-19). */
export function TrainingChoices({ cycles, selected, busy, disabled, hint, onPick }: TrainingChoicesProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const line = useTrainingLine();
  const many = cycles.length > 1;
  const blocked = busy || disabled;

  return (
    <View style={{ gap: spacing.md }}>
      {cycles.map((cycle) => (
        <View key={cycle.cycle_id} testID={`schedule-cycle-${cycle.cycle_id}`} style={{ gap: spacing.sm }}>
          {many ? <Text style={[typography.caption, { color: colors.textMuted }]}>{cycle.cycle_name}</Text> : null}
          {cycle.trainings.length === 0 ? (
            <Text style={[typography.body, { color: colors.textMuted }]}>{NO_TRAININGS_MESSAGE}</Text>
          ) : (
            cycle.trainings.map((training) => {
              const working = busy && selected?.cycleId === cycle.cycle_id && selected.templateId === training.template_id;
              const detail = line(training);
              return (
                <Pressable
                  key={training.template_id}
                  accessibilityRole="button"
                  accessibilityLabel={`${training.name}, ${detail}`}
                  accessibilityHint={hint}
                  accessibilityState={{ disabled: blocked, busy: working }}
                  disabled={blocked}
                  onPress={() => onPick({ cycleId: cycle.cycle_id, templateId: training.template_id })}
                  style={[
                    styles.option,
                    {
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      backgroundColor: colors.surface,
                      padding: spacing.md,
                      gap: spacing.sm,
                      opacity: disabled ? 0.6 : 1,
                    },
                  ]}>
                  <View style={[styles.text, { gap: spacing.xs }]}>
                    <Text style={[typography.body, styles.name, { color: colors.text }]}>{training.name}</Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>{detail}</Text>
                  </View>
                  {working ? <ActivityIndicator color={colors.primary} /> : <ChevronRight size={20} color={colors.textMuted} />}
                </Pressable>
              );
            })
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch, borderWidth: 1 },
  text: { flex: 1 },
  name: { fontFamily: fonts.textSemibold },
});
