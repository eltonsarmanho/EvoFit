import { Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { TrainingChoices } from '@/features/diary/components/training-choices';
import type { DayScheduling } from '@/features/diary/use-day-scheduling';
import { SCHEDULE_MESSAGES } from '@/features/training/use-schedule';
import { useTheme } from '@/theme/use-theme';

const STALE_MESSAGE = 'A lista de treinos está desatualizada. Atualize para agendar.';
const UNREAD_MESSAGE = 'Não foi possível carregar os treinos para agendar.';

/** "Agendar treino" on an empty day: one tap on a training schedules it (SCHD-10 to SCHD-20, UXS-17). */
export function ScheduleDay({ scheduling }: { scheduling: DayScheduling }) {
  const { colors, spacing, typography } = useTheme();
  const { state, selected, online, stale, busy } = scheduling;
  const result = <StatusMessage message={scheduling.message?.text} tone={scheduling.message?.ok ? 'success' : 'danger'} />;

  if (state === 'loading') return null;
  if (state === 'closed') {
    return (
      <View style={{ gap: spacing.md }}>
        {scheduling.closedText ? <Text style={[typography.body, { color: colors.textMuted }]}>{scheduling.closedText}</Text> : null}
        {result}
      </View>
    );
  }
  if (state === 'unread') {
    return (
      <View style={{ gap: spacing.md }}>
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
          {UNREAD_MESSAGE}
        </Text>
        <Button label="Tentar de novo" onPress={scheduling.onRetry} />
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          Agendar treino
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>Toque no treino para agendar.</Text>
      </View>
      <TrainingChoices
        cycles={scheduling.cycles}
        selected={selected}
        busy={busy}
        disabled={!online || stale}
        hint="Agenda neste dia."
        onPick={(choice) => void scheduling.onSchedule(choice)}
      />
      {!online ? <Text style={[typography.body, { color: colors.textMuted }]}>{SCHEDULE_MESSAGES.offline}</Text> : null}
      {online && stale ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.body, { color: colors.textMuted }]}>{STALE_MESSAGE}</Text>
          <Button label="Tentar de novo" onPress={scheduling.onRetry} />
        </View>
      ) : null}
      {result}
    </View>
  );
}
