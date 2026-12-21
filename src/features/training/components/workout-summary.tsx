import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { SKIP_REASON_LABELS, SKIP_REASONS } from '@/features/training/domain/skip';
import type { SkipReason } from '@/services/endpoints/diary';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type SummaryExercise = { id: number; name: string; done: boolean; ticked: number; sets: number };

type WorkoutSummaryProps = {
  exercises: SummaryExercise[];
  /** Every exercise already has a record: only the account of the workout is shown. */
  concluded: boolean;
  /** The server stores skipped exercises (SHOW-06). */
  canSkip: boolean;
  /** A record was refused and has to be solved before. */
  blocked: boolean;
  busy?: boolean;
  message: string | null;
  reasons: Partial<Record<number, SkipReason>>;
  onReason: (id: number, reason: SkipReason | null) => void;
  onOpen: (id: number) => void;
  onBack: () => void;
  onFinish: () => void;
};

/** "1 exercício" or "N exercícios". */
const counted = (total: number) => `${total} ${total === 1 ? 'exercício' : 'exercícios'}`;

/** The end of the workout: what was done, what was not, and the choice to finish or go back (PART-01 to PART-12). */
export function WorkoutSummary({
  exercises,
  concluded,
  canSkip,
  blocked,
  busy = false,
  message,
  reasons,
  onReason,
  onOpen,
  onBack,
  onFinish,
}: WorkoutSummaryProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const done = exercises.filter((exercise) => exercise.done);
  const pending = exercises.filter((exercise) => !exercise.done);
  const total = exercises.length;
  const feedback =
    pending.length === 0
      ? `Treino completo! Você fez ${total === 1 ? 'o único exercício' : `os ${total} exercícios`}.`
      : `Você chegou ao fim do treino. Fez ${done.length} de ${counted(total)}.`;

  // Nothing is written until the student confirms (PART-05, PART-07, PART-08).
  const ask = () => {
    const [title, text, action] =
      pending.length === 0
        ? [
            'Concluir o treino?',
            `${total === 1 ? 'Você marcou o único exercício.' : `Você marcou os ${total} exercícios.`} Depois de confirmar, não dá para desmarcar. As cargas ainda podem ser corrigidas.`,
            'Concluir treino',
          ]
        : [
            `Encerrar com ${pending.length} ${pending.length === 1 ? 'exercício pendente' : 'exercícios pendentes'}?`,
            `${pending.map((exercise) => exercise.name).join(', ')}. O treino conta como concluído e não dá para desmarcar.`,
            'Encerrar treino',
          ];
    Alert.alert(title, text, [{ text: 'Voltar', style: 'cancel' }, { text: action, onPress: onFinish }], { cancelable: true });
  };

  const cannotSkip = pending.length > 0 && !canSkip;
  const card = { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md };

  return (
    <View testID="workout-summary" style={[styles.card, card]}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        Resumo do treino
      </Text>
      {concluded ? null : <Text style={[typography.body, { color: colors.text }]}>{feedback}</Text>}

      <View style={[styles.counters, { gap: spacing.sm }]}>
        {[
          { label: 'Feitos', value: done.length, color: colors.success },
          { label: concluded ? 'Não feitos' : 'Pendentes', value: pending.length, color: colors.text },
        ].map(({ label, value, color }) => (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            style={[styles.counter, { borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm }]}>
            <Text style={[typography.title, { color }]}>{value}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
          </View>
        ))}
      </View>

      {done.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
            Feitos
          </Text>
          {done.map((exercise) => (
            <Text key={exercise.id} accessibilityLabel={`${exercise.name}, feito`} style={[typography.body, { color: colors.text }]}>
              {`✓ ${exercise.name}`}
            </Text>
          ))}
        </View>
      ) : null}

      {pending.length > 0 ? (
        <View style={{ gap: spacing.md }}>
          <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
            {concluded ? 'Não feitos' : 'Pendentes'}
          </Text>
          {pending.map((exercise) => (
            <View
              key={exercise.id}
              testID={`summary-pending-${exercise.id}`}
              style={[styles.item, { borderTopColor: colors.border, paddingTop: spacing.md, gap: spacing.sm }]}>
              <View style={{ gap: spacing.xs }}>
                <Text style={[typography.body, { color: colors.text }]}>{exercise.name}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {`${exercise.ticked} de ${exercise.sets} ${exercise.sets === 1 ? 'série marcada' : 'séries marcadas'}`}
                </Text>
              </View>
              {concluded ? null : (
                <>
                  <Button label="Abrir" variant="secondary" hint={exercise.name} onPress={() => onOpen(exercise.id)} />
                  {canSkip ? (
                    <View style={{ gap: spacing.xs }}>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>Por que não fez? (opcional)</Text>
                      <View style={[styles.chips, { gap: spacing.sm }]}>
                        {SKIP_REASONS.map((code) => {
                          const chosen = reasons[exercise.id] === code;
                          return (
                            <Pressable
                              key={code}
                              accessibilityRole="checkbox"
                              accessibilityLabel={SKIP_REASON_LABELS[code]}
                              accessibilityHint={`Motivo de ${exercise.name}`}
                              accessibilityState={{ checked: chosen }}
                              // One at most: another reason replaces it, the same one removes it (SKIP-01).
                              onPress={() => onReason(exercise.id, chosen ? null : code)}
                              style={[
                                styles.chip,
                                {
                                  borderColor: chosen ? colors.link : colors.borderStrong,
                                  borderWidth: chosen ? 2 : 1,
                                  borderRadius: radius.pill,
                                  paddingHorizontal: spacing.md,
                                },
                              ]}>
                              <Text style={[typography.body, chosen && styles.strong, { color: chosen ? colors.link : colors.text }]}>
                                {chosen ? `✓ ${SKIP_REASON_LABELS[code]}` : SKIP_REASON_LABELS[code]}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </>
              )}
            </View>
          ))}
        </View>
      ) : null}

      {concluded ? null : (
        <View style={{ gap: spacing.sm }}>
          {pending.length > 0 && !cannotSkip ? (
            <Text style={[typography.body, { color: colors.text }]}>
              {`${pending.length === 1 ? 'Falta' : 'Faltam'} ${counted(pending.length)}. Você ainda pode voltar e fazer.`}
            </Text>
          ) : null}
          {cannotSkip ? (
            <Text style={[typography.caption, { color: colors.textMuted }]}>Disponível depois da atualização do servidor.</Text>
          ) : null}
          {blocked ? (
            <Text style={[typography.caption, { color: colors.danger }]}>Resolva antes o exercício que não pôde ser salvo.</Text>
          ) : null}
          <StatusMessage message={message} tone="danger" variant="caption" />
          <Button
            label={pending.length > 0 ? 'Encerrar treino com pendências' : 'Concluir treino'}
            onPress={ask}
            loading={busy}
            disabled={cannotSkip || blocked}
          />
          <Button label="Voltar aos exercícios" variant="secondary" onPress={onBack} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  counters: { flexDirection: 'row' },
  counter: { flex: 1, alignItems: 'center', borderWidth: 1 },
  strong: { fontFamily: fonts.textSemibold },
  item: { borderTopWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { minHeight: minTouch, justifyContent: 'center' },
});
