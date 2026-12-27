import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { UndoToast } from '@/components/ui/undo-toast';
import { freeDays } from '@/features/diary/domain/free-days';
import { useScheduleChoice } from '@/features/diary/use-schedule-choice';
import { useScheduleUndo } from '@/features/diary/use-schedule-undo';
import { shortDate } from '@/features/home/domain/week';
import { useHome } from '@/features/home/use-home';
import { useCycleTrainings } from '@/features/training/queries';
import type { Cycle, CycleTraining } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

/** What can be done with a training without going to the calendar: today, or one of the next free days (UXS-23, UXS-24). */
export function TrainingActions({ cycle, training }: { cycle: Cycle; training: CycleTraining }) {
  const { colors, spacing, typography } = useTheme();
  const { today, todayCard } = useHome();
  const cycles = useCycleTrainings();
  const scheduling = useScheduleChoice();
  const undo = useScheduleUndo();
  const [choosing, setChoosing] = useState(false);

  const choice = { cycleId: cycle.cycle_id, templateId: training.template_id };
  const coversToday = cycle.start_date <= today && today <= cycle.end_date;
  const days = freeDays(cycles.data?.data ?? [], cycle, today);
  const scheduledToday = training.scheduled_dates?.some((entry) => entry.date === today) ?? false;
  const open = () => router.push(`/training/${today}`);
  const muted = [typography.body, { color: colors.textMuted }];

  const trainToday = async () => {
    undo.dismiss();
    if (await scheduling.pick(today, choice)) open();
  };
  const scheduleOn = async (date: string) => {
    if (!(await scheduling.pick(date, choice))) return;
    setChoosing(false);
    undo.scheduled(date, training.name);
  };

  let action = null;
  if (coversToday) {
    if (todayCard.kind === 'concluded') action = <Text style={muted}>Você já treinou hoje.</Text>;
    else if (todayCard.kind === 'scheduled' && scheduledToday) {
      action = <Button label={todayCard.resume ? 'Continuar treino' : 'Começar treino'} onPress={open} />;
    } else if (todayCard.kind === 'scheduled') action = <Text style={muted}>{`Hoje já tem ${todayCard.name}.`}</Text>;
    else if (todayCard.kind === 'rest') {
      action = (
        <Button
          label="Treinar hoje"
          onPress={() => void trainToday()}
          loading={scheduling.busy && !choosing}
          disabled={scheduling.blocked !== null}
        />
      );
    }
  }
  const schedules = (coversToday && todayCard.kind === 'rest') || days.length > 0;

  return (
    <View style={[styles.footer, { borderColor: colors.border, padding: spacing.lg, gap: spacing.sm }]}>
      <UndoToast message={undo.notice?.message ?? null} onUndo={undo.notice?.onUndo} />
      {schedules && scheduling.blocked ? <Text style={muted}>{scheduling.blocked}</Text> : null}
      {schedules && scheduling.stale ? <TextAction role="button" label="Tentar de novo" onPress={scheduling.retry} /> : null}
      {choosing ? null : <StatusMessage message={scheduling.error} tone="danger" />}
      {action}
      {days.length > 0 ? (
        <Button
          label="Agendar para outro dia"
          variant="secondary"
          disabled={scheduling.blocked !== null}
          onPress={() => {
            undo.dismiss();
            scheduling.clear();
            setChoosing(true);
          }}
        />
      ) : null}
      {choosing ? (
        <Sheet title="Agendar para qual dia?" onClose={() => setChoosing(false)} busy={scheduling.busy}>
          <Text style={muted}>Toque no dia para agendar.</Text>
          {days.map((date) => (
            <Button key={date} label={shortDate(date)} variant="secondary" disabled={scheduling.busy || scheduling.blocked !== null} onPress={() => void scheduleOn(date)} />
          ))}
          {scheduling.blocked ? <Text style={muted}>{scheduling.blocked}</Text> : null}
          <StatusMessage message={scheduling.error} tone="danger" />
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
});
