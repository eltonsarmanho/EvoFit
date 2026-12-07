import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { isDone } from '@/features/diary/domain/done-dates';
import { DayPicker } from '@/features/training/components/day-picker';
import { ScheduledDates } from '@/features/training/components/scheduled-dates';
import { formatBrDate } from '@/features/training/domain/dates';
import { useLocalConcludedCounts, useLocalConcludedDates } from '@/features/training/use-local-concluded-dates';
import { useScheduleTraining } from '@/features/training/use-schedule';
import { REMOVE_MESSAGES, useUnscheduleTraining } from '@/features/training/use-unschedule';
import type { Cycle, CycleTraining } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

type TrainingDetailProps = {
  cycle: Cycle;
  training: CycleTraining;
  /** "Executar agora" after a successful scheduling: open the workout of `date`. */
  onExecute: (date: string) => void;
};

/**
 * Metadata of one training, the scheduling flow and the removal of a schedule (TRAIN-53, TRAIN-58..63, UNSCH-03..14).
 * The name is not repeated here: the route shows it in the native bar (NAV-14, NAV-18).
 */
export function TrainingDetail({ cycle, training, onExecute }: TrainingDetailProps) {
  const { colors, spacing, typography } = useTheme();
  const { schedule, isPending } = useScheduleTraining();
  const [date, setDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scheduledOn, setScheduledOn] = useState<string | null>(null);
  const { unschedule, pendingDate } = useUnscheduleTraining();
  const localCounts = useLocalConcludedCounts();
  const concludedLocally = useLocalConcludedDates();
  const done = new Set(
    (training.scheduled_dates ?? []).filter((entry) => isDone(training, entry, localCounts)).map((entry) => entry.date),
  );
  const [removal, setRemoval] = useState<{ ok: boolean; text: string } | null>(null);

  const choose = (next: string) => {
    setDate(next);
    setError(null);
    setScheduledOn(null);
  };

  const confirm = async () => {
    if (!date) return;
    setError(null);
    setScheduledOn(null);
    const outcome = await schedule({ training_date: date, template_id: training.template_id, cycle_id: cycle.cycle_id });
    if (outcome.ok) setScheduledOn(outcome.date);
    else if (outcome.reason !== 'busy') setError(outcome.message);
  };

  const remove = async (target: string) => {
    setRemoval(null);
    const outcome = await unschedule(target);
    if (outcome.ok) setRemoval({ ok: true, text: REMOVE_MESSAGES.success });
    else if (outcome.reason !== 'busy') setRemoval({ ok: false, text: outcome.message });
  };

  const askRemoval = (target: string) =>
    Alert.alert(
      'Remover agendamento?',
      `O treino de ${formatBrDate(target)} deixa de estar agendado.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Remover', style: 'destructive', onPress: () => void remove(target) },
      ],
      { cancelable: true },
    );

  const { exercise_count: exercises, scheduled_count: times } = training;
  const muted = [typography.body, { color: colors.textMuted }];

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
      <View style={{ gap: spacing.sm }}>
        <Text style={muted}>{`Nível ${training.level}`}</Text>
        {training.frequency ? <Text style={muted}>{training.frequency}</Text> : null}
        <Text style={muted}>{`${exercises} ${exercises === 1 ? 'exercício' : 'exercícios'}`}</Text>
        <Text style={muted}>{`Agendado ${times} ${times === 1 ? 'vez' : 'vezes'}`}</Text>
        <Text style={muted}>{`Ciclo ${cycle.cycle_name}: ${formatBrDate(cycle.start_date)} a ${formatBrDate(cycle.end_date)}`}</Text>
      </View>

      <ScheduledDates
        dates={training.scheduled_dates}
        done={done}
        concludedLocally={concludedLocally}
        pendingDate={pendingDate}
        onRemove={askRemoval}
      />
      <StatusMessage message={removal?.text} tone={removal?.ok ? 'success' : 'danger'} />

      <View style={{ gap: spacing.md }}>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          Agendar treino
        </Text>
        <DayPicker cycleStart={cycle.start_date} cycleEnd={cycle.end_date} selected={date} onSelect={choose} />
        <Button label="Agendar" onPress={() => void confirm()} loading={isPending} disabled={date === null} />
        <StatusMessage message={error} tone="danger" />
        {scheduledOn ? (
          <View style={{ gap: spacing.md }}>
            <StatusMessage message="Treino agendado." tone="success" />
            <Button label="Executar agora" onPress={() => onExecute(scheduledOn)} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}
