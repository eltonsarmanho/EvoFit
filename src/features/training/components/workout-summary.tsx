import { ChevronRight, CircleCheck, Circle, Lock } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { SKIP_REASON_LABELS, SKIP_REASONS, skippedLabel } from '@/features/training/domain/skip';
import type { SkipReason } from '@/services/endpoints/diary';
import { fonts, largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

export type SummaryExercise = {
  id: number;
  name: string;
  done: boolean;
  ticked: number;
  sets: number;
  /** What was lifted, as it reads ("40 kg", "Peso corporal"). */
  load: string;
  /** The reason of a skipped one already recorded, empty without one. */
  skipped?: string | null;
};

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
  onFinish: () => void;
  /** What scrolls above the summary. */
  header?: ReactNode;
};

/** "1 exercício" or "N exercícios". */
const counted = (total: number) => `${total} ${total === 1 ? 'exercício' : 'exercícios'}`;

function Reasons({ label, chosen, hint, onChoose }: { label: string; chosen: SkipReason | undefined; hint: string; onChoose: (reason: SkipReason | null) => void }) {
  const { colors, spacing, radius, typography } = useTheme();
  return (
    <View accessibilityLabel={label} style={[styles.chips, { gap: spacing.sm }]}>
      {SKIP_REASONS.map((code) => {
        const checked = chosen === code;
        return (
          <Pressable
            key={code}
            accessibilityRole="checkbox"
            accessibilityLabel={SKIP_REASON_LABELS[code]}
            accessibilityHint={hint}
            accessibilityState={{ checked }}
            // One at most: another reason replaces it, the same one removes it (SKIP-01).
            onPress={() => onChoose(checked ? null : code)}
            style={[
              styles.chip,
              { borderColor: checked ? colors.link : colors.borderStrong, borderWidth: checked ? 2 : 1, borderRadius: radius.pill, paddingHorizontal: spacing.md },
            ]}>
            <Text style={[typography.body, checked && styles.strong, { color: checked ? colors.link : colors.text }]}>
              {checked ? `✓ ${SKIP_REASON_LABELS[code]}` : SKIP_REASON_LABELS[code]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The end of the workout: each exercise a way back to it, and one button to finish (UXS-10 to UXS-12). */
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
  onFinish,
  header,
}: WorkoutSummaryProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const large = useFontScale() >= largeText;
  const pending = exercises.filter((exercise) => !exercise.done);
  const total = exercises.length;
  const done = total - pending.length;
  const title =
    pending.length > 0 ? `Você fez ${done} de ${counted(total)}` : total === 1 ? 'Você fez o único exercício' : `Você fez os ${total} exercícios`;

  // One reason for all, until the student asks to tell them apart.
  const [apart, setApart] = useState(() => new Set(pending.map((exercise) => reasons[exercise.id])).size > 1);
  const shared = pending.length > 0 ? reasons[pending[0].id] : undefined;
  const chooseAll = (reason: SkipReason | null) => pending.forEach((exercise) => onReason(exercise.id, reason));
  const toggleApart = () => {
    if (apart) chooseAll(shared ?? null);
    setApart(!apart);
  };

  // Only what cannot be taken back with loss asks first (UXS-11, UXS-12).
  const finish = () => {
    if (pending.length === 0) return onFinish();
    const partial = pending.some((exercise) => exercise.ticked > 0);
    Alert.alert(
      `Encerrar com ${pending.length} ${pending.length === 1 ? 'exercício pendente' : 'exercícios pendentes'}?`,
      `${pending.map((exercise) => exercise.name).join(', ')}. O treino conta como concluído e não dá para desmarcar.${partial ? ' As séries já marcadas neles não são guardadas.' : ''}`,
      [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Encerrar treino', onPress: onFinish },
      ],
      { cancelable: true },
    );
  };

  const cannotSkip = pending.length > 0 && !canSkip;
  const detail = (exercise: SummaryExercise) => {
    if (typeof exercise.skipped === 'string') return skippedLabel(exercise.skipped);
    if (exercise.done) return exercise.load;
    return `${exercise.ticked} de ${exercise.sets} ${exercise.sets === 1 ? 'série' : 'séries'} · conta como não feito`;
  };

  const footer = concluded ? null : (
    <View style={{ gap: spacing.sm, paddingHorizontal: large ? 0 : spacing.lg }}>
      {cannotSkip ? <Text style={[typography.caption, { color: colors.textMuted }]}>Disponível depois da atualização do servidor.</Text> : null}
      {blocked ? <Text style={[typography.caption, { color: colors.danger }]}>Resolva antes o exercício que não pôde ser salvo.</Text> : null}
      <StatusMessage message={message} tone="danger" variant="caption" />
      <Button
        label={pending.length > 0 ? `Encerrar com ${pending.length} ${pending.length === 1 ? 'pendente' : 'pendentes'}` : 'Concluir treino'}
        onPress={finish}
        loading={busy}
        disabled={cannotSkip || blocked}
      />
    </View>
  );

  return (
    <View testID="workout-summary" style={[styles.fill, { gap: spacing.md }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
        {header}
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          {title}
        </Text>
        {pending.length > 0 && !concluded ? (
          <Text style={[typography.body, { color: colors.textMuted }]}>Ainda dá para voltar: toque num exercício.</Text>
        ) : null}

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.md }]}>
          {exercises.map((exercise, index) => {
            const Icon = exercise.done ? CircleCheck : Circle;
            return (
              <Pressable
                key={exercise.id}
                testID={`summary-row-${exercise.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${exercise.name}, ${exercise.done ? 'feito' : 'não feito'}, ${detail(exercise)}`}
                accessibilityHint="Abre o exercício."
                onPress={() => onOpen(exercise.id)}
                style={[styles.row, { gap: spacing.sm, paddingVertical: spacing.sm, borderTopColor: colors.border, borderTopWidth: index === 0 ? 0 : 1 }]}>
                <Icon size={20} color={exercise.done ? colors.success : colors.textMuted} />
                <View style={styles.fill}>
                  <Text style={[typography.body, { color: colors.text }]}>{exercise.name}</Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{detail(exercise)}</Text>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </Pressable>
            );
          })}
        </View>

        {concluded || pending.length === 0 || !canSkip ? null : (
          <View style={{ gap: spacing.sm }}>
            <Text style={[typography.body, { color: colors.text }]}>
              {pending.length === 1 ? 'Por que não fez o que faltou? (opcional)' : 'Por que não fez os que faltaram? (opcional)'}
            </Text>
            {apart ? (
              pending.map((exercise) => (
                <View key={exercise.id} testID={`summary-reason-${exercise.id}`} style={{ gap: spacing.xs }}>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{exercise.name}</Text>
                  <Reasons
                    label={`Motivo de ${exercise.name}`}
                    hint={`Motivo de ${exercise.name}`}
                    chosen={reasons[exercise.id]}
                    onChoose={(reason) => onReason(exercise.id, reason)}
                  />
                </View>
              ))
            ) : (
              <Reasons label="Motivo" hint="Vale para todos os pendentes." chosen={shared} onChoose={chooseAll} />
            )}
            {pending.length > 1 ? (
              <TextAction role="button" label={apart ? 'Usar um motivo para todos' : 'Motivos diferentes por exercício'} onPress={toggleApart} />
            ) : null}
          </View>
        )}

        {!concluded && pending.length === 0 ? (
          <View style={[styles.row, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm }]}>
            <Lock size={20} color={colors.warning} />
            <Text style={[typography.body, styles.fill, { color: colors.text }]}>
              Depois de concluir não dá para desmarcar. As cargas ainda podem ser corrigidas.
            </Text>
          </View>
        ) : null}
        {large ? footer : null}
      </ScrollView>
      {large ? null : footer}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  card: { borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  strong: { fontFamily: fonts.textSemibold },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { minHeight: minTouch, justifyContent: 'center' },
});
