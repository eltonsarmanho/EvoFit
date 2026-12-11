import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { FREE_HINT } from '@/features/free-training/domain';
import type { DayScheduling } from '@/features/diary/use-day-scheduling';
import { SCHEDULE_MESSAGES } from '@/features/training/use-schedule';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const NO_TRAININGS_MESSAGE = 'Nenhum treino neste ciclo. Fale com seu treinador.';
const STALE_MESSAGE = 'A lista de treinos está desatualizada. Atualize para agendar.';
const UNREAD_MESSAGE = 'Não foi possível carregar os treinos para agendar.';

/** "Agendar treino" on an empty day: choose one training and schedule it (SCHD-10 to SCHD-20). */
export function ScheduleDay({ scheduling }: { scheduling: DayScheduling }) {
  const { colors, spacing, radius, typography } = useTheme();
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

  const many = scheduling.cycles.length > 1;
  return (
    <View style={{ gap: spacing.md }}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        Agendar treino
      </Text>
      {scheduling.cycles.map((cycle) => (
        <View key={cycle.cycle_id} testID={`schedule-cycle-${cycle.cycle_id}`} style={{ gap: spacing.sm }}>
          {many ? <Text style={[typography.caption, { color: colors.textMuted }]}>{cycle.cycle_name}</Text> : null}
          {cycle.trainings.length === 0 ? (
            <Text style={[typography.body, { color: colors.textMuted }]}>{NO_TRAININGS_MESSAGE}</Text>
          ) : (
            <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
              {cycle.trainings.map((training) => {
                const checked = selected?.cycleId === cycle.cycle_id && selected.templateId === training.template_id;
                const detail = training.free ? FREE_HINT : `Nível ${training.level}`;
                return (
                  <Pressable
                    key={training.template_id}
                    accessibilityRole="radio"
                    accessibilityLabel={training.free ? training.name : `${training.name}, nível ${training.level}`}
                    accessibilityState={{ checked, disabled: busy }}
                    disabled={busy}
                    onPress={() => scheduling.onSelect({ cycleId: cycle.cycle_id, templateId: training.template_id })}
                    style={[
                      styles.option,
                      {
                        borderColor: checked ? colors.primary : colors.border,
                        borderWidth: checked ? 2 : 1,
                        borderRadius: radius.md,
                        backgroundColor: colors.surface,
                        padding: spacing.md,
                        gap: spacing.sm,
                      },
                    ]}>
                    <View style={[styles.text, { gap: spacing.xs }]}>
                      <Text style={[typography.body, { color: colors.text, fontFamily: fonts.textSemibold }]}>{training.name}</Text>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>{detail}</Text>
                    </View>
                    {checked ? <Check size={22} color={colors.link} /> : null}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ))}
      {!online ? <Text style={[typography.body, { color: colors.textMuted }]}>{SCHEDULE_MESSAGES.offline}</Text> : null}
      {online && stale ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.body, { color: colors.textMuted }]}>{STALE_MESSAGE}</Text>
          <Button label="Tentar de novo" onPress={scheduling.onRetry} />
        </View>
      ) : null}
      <Button label="Agendar" onPress={() => void scheduling.onSchedule()} loading={busy} disabled={selected === null || !online || stale} />
      {result}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  text: { flex: 1 },
});
