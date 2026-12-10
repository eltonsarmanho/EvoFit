import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EXTRA_REST_SECONDS, MAX_REST_SECONDS, formatClock, spokenTime } from '@/features/training/domain/rest';
import type { useRestTimer } from '@/features/training/use-rest-timer';
import { useTheme } from '@/theme/use-theme';

type RestTimerProps = {
  /** Rest of the exercise in seconds (`parseRestSeconds`); null means no timer. */
  seconds: number | null;
  timer: Pick<ReturnType<typeof useRestTimer>, 'remaining' | 'running' | 'finished' | 'skip' | 'extend'>;
};

/** The rest countdown of an exercise (TRAIN-45, TRAIN-47, TRAIN-48); its state lives in `useRestTimer`. */
export function RestTimer({ seconds, timer }: RestTimerProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const phase = seconds === null ? null : timer.running ? 'running' : timer.finished ? 'finished' : null;
  // Spoken at the start and at the end only: a live region would read every second (HARD-07).
  // The time left only goes up when a rest starts, a restart during another rest included, or on "+15 s", which says so.
  const left = useRef(0);
  const extending = useRef(false);
  useEffect(() => {
    const now = phase === 'running' ? timer.remaining : 0;
    if (now > left.current) {
      AccessibilityInfo.announceForAccessibility(
        extending.current ? `Mais ${EXTRA_REST_SECONDS} segundos.` : `Descanso de ${seconds} segundos.`,
      );
    }
    extending.current = false;
    left.current = now;
  }, [phase, seconds, timer.remaining]);
  useEffect(() => {
    if (phase === 'finished') AccessibilityInfo.announceForAccessibility('Descanso concluído');
  }, [phase]);
  if (!phase) return null;

  return (
    <View
      style={[styles.box, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm }]}>
      <Text style={[typography.caption, { color: colors.textMuted }]}>Descanso</Text>
      {timer.running ? (
        <>
          <Text accessibilityLabel={`Descanso: ${spokenTime(timer.remaining)}`} style={[typography.title, { color: colors.text }]}>
            {formatClock(timer.remaining)}
          </Text>
          <View style={[styles.row, { gap: spacing.sm }]}>
            <View style={styles.fill}>
              <Button
                label={`+${EXTRA_REST_SECONDS} s`}
                hint="Soma 15 segundos ao descanso."
                disabled={timer.remaining >= MAX_REST_SECONDS}
                onPress={() => {
                  extending.current = true;
                  timer.extend();
                }}
              />
            </View>
            <View style={styles.fill}>
              <Button label="Pular" hint="Encerra o descanso." onPress={timer.skip} />
            </View>
          </View>
        </>
      ) : (
        <Text style={[typography.body, { color: colors.text }]}>Descanso concluído</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {},
  row: { flexDirection: 'row' },
  fill: { flex: 1 },
});
