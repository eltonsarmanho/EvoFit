import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, StyleSheet, Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { LoadEntry } from '@/features/training/components/load-entry';
import { RestTimer } from '@/features/training/components/rest-timer';
import { SetCheck } from '@/features/training/components/set-check';
import { StatusBadge, STATUS_LABELS } from '@/features/training/components/status-badge';
import { VideoLinks } from '@/features/training/components/video-links';
import { useSettings } from '@/features/settings/store';
import { useExerciseDraft } from '@/features/training/draft-store';
import { isPyramid, setCount, validateLoad } from '@/features/training/domain/loads';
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
  /** False when the card is not the page in view: an open video is closed (VID-04). */
  active?: boolean;
};

/** `2026-11-27` becomes `27/11/2026`; anything else is shown as received. */
function formatDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

/** One exercise of the workout (TRAIN-04, TRAIN-05, TRAIN-12, TRAIN-15): presentation over the draft hook. */
export function ExerciseCard({ exercise, onUnmarked, active = true }: ExerciseCardProps) {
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

  const pyramid = isPyramid(exercise.planned_reps);
  const sets = setCount(exercise);
  const hasInvalidLoad = draft.loads.some((load) => !validateLoad(load).ok);

  const toggle = (index: number) => {
    // A rest starts after ticking a set that is not the last one (TRAIN-45).
    if (!draft.checked[index] && index < sets - 1) timer.start();
    void draft.toggleSet(index);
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

  const conclude = async (confirmed = false) => {
    sent.current = true;
    setNotice(null);
    const result = await draft.conclude(confirmed);
    if (!result.ok && result.reason === 'confirm') askFinish(result.total);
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

  // Nothing is written until the student confirms; "Voltar", back and a tap outside change nothing (TOG-12).
  const askFinish = (total: number) =>
    Alert.alert(
      'Concluir o treino?',
      `${total === 1 ? 'Você marcou o único exercício.' : `Você marcou os ${total} exercícios.`} Depois de confirmar, não dá para desmarcar. As cargas ainda podem ser corrigidas.`,
      [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Concluir treino', onPress: () => void conclude(true) },
      ],
      { cancelable: true },
    );

  const last = exercise.last_session_weight
    ? `Última sessão: ${exercise.last_session_weight}${exercise.last_session_date ? ` em ${formatDate(exercise.last_session_date)}` : ''}`
    : null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }]}>
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          {exercise.exercise_name}
        </Text>
        {exercise.category ? <Text style={[typography.caption, { color: colors.textMuted }]}>{exercise.category}</Text> : null}
        {exercise.details ? <Text style={[typography.body, { color: colors.text }]}>{exercise.details}</Text> : null}
        {last ? <Text style={[typography.caption, { color: colors.textMuted }]}>{last}</Text> : null}
      </View>

      <StatusBadge status={draft.status} concluded={draft.concluded} />
      {draft.concluded && draft.dirty ? (
        <Text style={[typography.caption, { color: colors.warning }]}>Alterado: toque em Salvar alteração</Text>
      ) : null}

      <VideoLinks urls={exercise.urls} active={active} />

      <View style={{ gap: spacing.sm }}>
        {draft.loads.map((load, index) => (
          <LoadEntry
            key={index}
            label={pyramid ? `Carga da série ${index + 1} (kg)` : 'Carga (kg)'}
            value={load}
            onChange={(text) => void draft.setLoad(index, text)}
          />
        ))}
      </View>

      <View style={[styles.checks, { gap: spacing.xs }]}>
        {Array.from({ length: sets }, (_, index) => (
          <SetCheck key={index} index={index} checked={draft.checked[index] ?? false} onToggle={() => toggle(index)} />
        ))}
      </View>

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

      {!draft.concluded ? <Button label="Concluir exercício" onPress={() => void conclude()} disabled={hasInvalidLoad} /> : null}
      {draft.concluded && draft.dirty ? (
        <Button label="Salvar alteração" onPress={() => void conclude()} disabled={hasInvalidLoad || draft.removing} />
      ) : null}
      {draft.concluded && !draft.workoutConcluded && draft.status !== 'attention' ? (
        <Button label="Desmarcar exercício" onPress={() => void unmark()} disabled={draft.status === 'sending' || draft.removing} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  checks: { flexDirection: 'row', flexWrap: 'wrap' },
});
