import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, StyleSheet, Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { RestTimer } from '@/features/training/components/rest-timer';
import { SetTable } from '@/features/training/components/set-table';
import { StatusBadge, STATUS_LABELS } from '@/features/training/components/status-badge';
import { VideoLinks } from '@/features/training/components/video-links';
import { useSettings } from '@/features/settings/store';
import { useExerciseDraft } from '@/features/training/draft-store';
import { describeDetails } from '@/features/training/domain/details';
import { prefillLoads, setCount, validateLoad } from '@/features/training/domain/loads';
import { parseRestSeconds } from '@/features/training/domain/rest';
import { useRestTimer } from '@/features/training/use-rest-timer';
import type { DayExercise } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

const UNMARK_MESSAGES = {
  offline: 'Precisa de internet para desmarcar.',
  failed: 'Não foi possível desmarcar. Tente de novo.',
  concluded: 'Este treino já foi concluído.',
} as const;

type ExerciseCardProps = {
  exercise: DayExercise;
  /** Called after an unmark or a discard: what was read from the server about the exercise is old. */
  onUnmarked?: () => void;
  /** Called when the exercise gets concluded here, by the last tick or by the button. */
  onConcluded?: () => void;
  /** False when the card is not the page in view: an open video is closed (VID-04). */
  active?: boolean;
};

/** `2026-11-27` becomes `27/11/2026`; anything else is shown as received. */
function formatDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

/** One exercise of the workout (TRAIN-04, TRAIN-05, TRAIN-12, TRAIN-15): presentation over the draft hook. */
export function ExerciseCard({ exercise, onUnmarked, onConcluded, active = true }: ExerciseCardProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const draft = useExerciseDraft(exercise.id);
  // Off by default: without the choice there is no countdown, vibration or screen kept on (CONF-06).
  const restEnabled = useSettings((state) => state.values.rest_timer_enabled);
  const restSeconds = restEnabled ? parseRestSeconds(exercise.details) : null;
  const timer = useRestTimer(restSeconds);
  const [notice, setNotice] = useState<string | null>(null);

  const askDiscard = () =>
    Alert.alert(
      'Descartar as cargas?',
      `As cargas digitadas de ${exercise.exercise_name} serão apagadas.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Descartar', style: 'destructive', onPress: () => void draft.discard().then((done) => done && onUnmarked?.()) },
      ],
      { cancelable: true },
    );

  const sets = setCount(exercise);
  const hasInvalidLoad = draft.loads.some((load) => !validateLoad(load).ok);

  // A held conclusion (PART-09) shows as concluded, though nothing is written until the summary confirms it.
  const concluded = draft.concluded || draft.held;
  const skipped = draft.skipped !== null;

  const toggle = (index: number) => {
    const ticking = !draft.checked[index];
    // The tick of the last open set concludes the exercise (NEXT-01), never one already concluded (NEXT-07).
    const completes = ticking && !concluded && draft.checked.every((done, position) => done || position === index);
    // A rest starts after ticking a set that is not the last one (TRAIN-45).
    if (ticking && !completes && index < sets - 1) timer.start();
    void draft.toggleSet(index);
    if (completes && !hasInvalidLoad) void conclude();
  };

  // Spoken only for what the student sent here. Queued, so on iOS it does not cut another announcement. Whether the
  // move to the next exercise cuts it can only be heard on a device.
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current || draft.status === 'not_done' || draft.status === 'sending') return;
    AccessibilityInfo.announceForAccessibilityWithOptions(`${exercise.exercise_name}: ${STATUS_LABELS[draft.status]}`, {
      queue: true,
    });
  }, [draft.status, exercise.exercise_name]);

  const conclude = async () => {
    const already = concluded;
    sent.current = true;
    setNotice(null);
    const result = await draft.conclude(false);
    // `confirm` is the last one of the workout: it is held and confirmed in the summary.
    if (!already && (result.ok || result.reason === 'confirm')) onConcluded?.();
  };

  const unmark = async () => {
    sent.current = false;
    setNotice(null);
    const result = await draft.unmark();
    if (result.ok) {
      AccessibilityInfo.announceForAccessibility(`${exercise.exercise_name}: Não concluído`);
      onUnmarked?.();
    } else if (result.reason !== 'ignored') setNotice(UNMARK_MESSAGES[result.reason]);
  };

  const details = exercise.details ? describeDetails(exercise.details) : '';
  const last = exercise.last_session_weight
    ? `Última sessão: ${exercise.last_session_weight}${exercise.last_session_date ? ` em ${formatDate(exercise.last_session_date)}` : ''}`
    : null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }]}>
      <VideoLinks urls={exercise.urls} active={active}>
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          {exercise.exercise_name}
        </Text>
        {exercise.category ? <Text style={[typography.caption, { color: colors.textMuted }]}>{exercise.category}</Text> : null}
        {details ? <Text style={[typography.body, { color: colors.text }]}>{details}</Text> : null}
        {last ? <Text style={[typography.caption, { color: colors.textMuted }]}>{last}</Text> : null}
      </View>
      </VideoLinks>

      <StatusBadge status={draft.status} concluded={concluded} skipped={draft.skipped} />
      {draft.held ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>Falta confirmar no resumo do treino.</Text>
      ) : null}
      {draft.concluded && draft.dirty ? (
        <Text style={[typography.caption, { color: colors.warning }]}>Alterado: toque em Salvar alteração</Text>
      ) : null}

      <SetTable
        exercise={exercise}
        loads={draft.loads}
        checked={draft.checked}
        previous={prefillLoads(exercise.last_session_weight, exercise)}
        onLoadChange={(index, text) => void draft.setLoad(index, text)}
        onLoadAllChange={(text) => void draft.setAllLoads(text)}
        onToggle={toggle}
        disabled={skipped}
      />

      <RestTimer seconds={restSeconds} timer={timer} />

      <StatusMessage message={draft.saveError} tone="danger" variant="caption" />

      {draft.status === 'attention' ? (
        <View style={{ gap: spacing.sm }}>
          <StatusMessage message="Este exercício não pôde ser salvo. Toque para tentar de novo." tone="danger" variant="caption" />
          <Button label="Tentar de novo" onPress={() => {
              sent.current = true;
              void draft.retry();
            }} />
          <Button label="Descartar" variant="destructive" onPress={askDiscard} />
        </View>
      ) : null}

      <StatusMessage message={notice} tone="danger" variant="caption" />

      {!concluded ? <Button label="Concluir exercício" onPress={() => void conclude()} disabled={hasInvalidLoad} /> : null}
      {draft.concluded && draft.dirty ? (
        <Button label="Salvar alteração" onPress={() => void conclude()} disabled={hasInvalidLoad || draft.removing} />
      ) : null}
      {draft.held ? <Button label="Desmarcar exercício" onPress={draft.release} /> : null}
      {draft.concluded && !draft.workoutConcluded && draft.status !== 'attention' ? (
        <Button label="Desmarcar exercício" onPress={() => void unmark()} disabled={draft.status === 'sending' || draft.removing} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
});
