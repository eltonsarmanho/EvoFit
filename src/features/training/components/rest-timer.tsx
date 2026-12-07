import { Timer } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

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
  const phase = seconds === null ? null : timer.running ? 'running' : timer.finished ? 'finished' : null;
  // Spoken at the start and at the end only: a live region would read every second (HARD-07).
  // The time left only goes up when a rest starts, a restart during another rest included.
  const left = useRef(0);
  useEffect(() => {
    const now = phase === 'running' ? timer.remaining : 0;
    if (now > left.current) AccessibilityInfo.announceForAccessibility(`Descanso de ${seconds} segundos.`);
    left.current = now;
  }, [phase, seconds, timer.remaining]);
  useEffect(() => {
    if (phase === 'finished') AccessibilityInfo.announceForAccessibility('Descanso concluído');
  }, [phase]);
  if (!phase) return null;

  return (
    <View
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
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
});
