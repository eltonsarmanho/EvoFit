import { Pressable, Text, View } from 'react-native';

import { formatBrDate } from '@/features/training/domain/dates';
import type { CycleTraining } from '@/services/endpoints/diary';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type ScheduledDate = NonNullable<CycleTraining['scheduled_dates']>[number];

type ScheduledDatesProps = {
  /** From `cycle-trainings`; absent on an older backend, which hides the whole list (UNSCH-14). */
  dates: ScheduledDate[] | undefined;
  /** Dates with every exercise concluded (DIARY-40). */
  done: ReadonlySet<string>;
  /** Dates with an exercise concluded on this device (UNSCH-05). */
  concludedLocally: ReadonlySet<string>;
  /** The date being removed, if any (UNSCH-13). */
  pendingDate: string | null;
  onRemove: (date: string) => void;
};

/** One line per scheduled date with "Remover agendamento", "Treino iniciado" or "Treino concluído" (UNSCH-03..05, UNSCH-14). */
export function ScheduledDates({ dates, done, concludedLocally, pendingDate, onRemove }: ScheduledDatesProps) {
  const { colors, spacing, radius, typography } = useTheme();
  if (!dates || dates.length === 0) return null;

  return (
    <View style={{ gap: spacing.sm }}>
      {dates.map(({ date, has_executions: hasExecutions, completed }) => {
        const recorded = hasExecutions || concludedLocally.has(date);
        const removing = pendingDate === date;
        return (
          <View key={date} style={{ gap: spacing.sm }}>
            <Text style={[typography.body, { color: colors.text }]}>{`Agendado para ${formatBrDate(date)}`}</Text>
            {done.has(date) ? (
              <Text style={[typography.body, { color: colors.success }]}>Treino concluído</Text>
            ) : recorded ? (
              <Text style={[typography.body, { color: colors.textMuted }]}>
                {completed === false ? 'Treino iniciado. Não pode ser removido.' : 'Este treino já tem registros. Não pode ser removido.'}
              </Text>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remover agendamento de ${formatBrDate(date)}`}
                accessibilityState={{ disabled: removing, busy: removing }}
                disabled={removing}
                onPress={() => onRemove(date)}
                style={{
                  minHeight: minTouch,
                  minWidth: minTouch,
                  alignItems: 'center',
                  justifyContent: 'center',
                  alignSelf: 'flex-start',
                  borderColor: colors.danger,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  paddingHorizontal: spacing.lg,
                  opacity: removing ? 0.6 : 1,
                }}>
                <Text style={[typography.body, { color: colors.danger, fontWeight: '600' }]}>Remover agendamento</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
}
