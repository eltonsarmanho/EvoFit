import { Timer } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import type { useRestTimer } from '@/features/training/use-rest-timer';
import { useTheme } from '@/theme/use-theme';

type RestTimerProps = {
  /** Rest of the exercise in seconds (`parseRestSeconds`); null means no timer. */
  seconds: number | null;
  timer: Pick<ReturnType<typeof useRestTimer>, 'remaining' | 'running' | 'finished' | 'skip'>;
};

/** The rest countdown of an exercise (TRAIN-45, TRAIN-47, TRAIN-48); its state lives in `useRestTimer`. */
export function RestTimer({ seconds, timer }: RestTimerProps) {
  const { colors, spacing, radius, typography } = useTheme();
  if (seconds === null || (!timer.running && !timer.finished)) return null;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm }]}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Timer size={20} color={colors.primary} />
        <Text style={[typography.body, { color: colors.text }]}>
          {timer.running ? `Descanso: ${timer.remaining} s` : 'Descanso concluído'}
        </Text>
      </View>
      {timer.running ? <Button label="Pular descanso" onPress={timer.skip} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {},
  row: { flexDirection: 'row', alignItems: 'center' },
});
