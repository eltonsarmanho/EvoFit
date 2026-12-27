import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { TextAction } from '@/components/ui/text-action';
import { RestTimer } from '@/features/training/components/rest-timer';
import { SetTable } from '@/features/training/components/set-table';
import { StatusBadge, STATUS_LABELS } from '@/features/training/components/status-badge';
import { VideoLinks } from '@/features/training/components/video-links';
import { changeSettings, useSettings } from '@/features/settings/store';
import { useExerciseDraft } from '@/features/training/draft-store';
import { describeDetails } from '@/features/training/domain/details';
import { prefillLoads, setCount, validateLoad } from '@/features/training/domain/loads';
import { parseRestSeconds } from '@/features/training/domain/rest';
import { useRestTimer } from '@/features/training/use-rest-timer';
import type { DayExercise } from '@/services/endpoints/diary';
import { fonts, largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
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
  /** The arrows beside the main button; absent at an end of the workout. */
  onPrevious?: () => void;
  onNext?: () => void;
  /** Goes to the next pending exercise, or to the summary: the main button of a finished one (UXS-02). */
  onAdvance?: () => void;
  /** "Marcar todas as séries" concluded the exercise: `undo` takes it back and says why when it cannot. */
  onMarkedAll?: (undo: () => Promise<string | null>) => void;
  /** The student did something else: what offered an undo goes away. */
  onAction?: () => void;
  /** What scrolls above the card. */
  header?: ReactNode;
  /** A notice right above the main button. */
  notice?: ReactNode;
};

const REST_ON = 'Ligado. A contagem começa quando você marcar uma série.';
const UNDO_FAILED = 'Não foi possível desfazer agora. Tente de novo.';

/** Categories that are not a muscle: the tag is neutral and read as "Tipo" (WUI-02). */
const NOT_A_MUSCLE = ['alongamento', 'aquecimento'];

/** The category of the exercise as a tag, the muscle worked in the link color (WUI-01 to WUI-04, WUI-14). */
function MuscleTag({ category }: { category: string }) {
  const { colors, spacing, radius, typography } = useTheme();
  const neutral = NOT_A_MUSCLE.includes(category.trim().toLowerCase());
  return (
    <View
      accessible
      accessibilityLabel={`${neutral ? 'Tipo' : 'Músculo trabalhado'}: ${category}`}
      style={[
        styles.tag,
        { borderColor: neutral ? colors.borderStrong : colors.link, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
      ]}>
      <Text style={[typography.caption, styles.tagText, { color: neutral ? colors.textMuted : colors.link }]}>{category}</Text>
    </View>
  );
}

/** `2026-11-27` becomes `27/11`; anything else is left out. */
function shortDay(value: string | null): string | null {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(value ?? '');
  return match ? `${match[2]}/${match[1]}` : null;
}

function Arrow({ label, Icon, onPress }: { label: string; Icon: LucideIcon; onPress?: () => void }) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.arrow, { borderColor: colors.borderStrong, borderRadius: radius.md, opacity: onPress ? 1 : 0.4 }]}>
      <Icon size={24} color={colors.text} />
    </Pressable>
  );
}

/**
 * One exercise of the workout (TRAIN-04, TRAIN-05, TRAIN-12, TRAIN-15) with its one main button at the bottom (UXS-01,
 * UXS-02): presentation over the draft hook.
 */
export function ExerciseCard({
  exercise,
  onUnmarked,
  onConcluded,
  active = true,
  onPrevious,
  onNext,
  onAdvance,
  onMarkedAll,
  onAction,
  header,
  notice: toast,
}: ExerciseCardProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const draft = useExerciseDraft(exercise.id);
  // Off by default: without the choice there is no countdown, vibration or screen kept on (CONF-06).
  const restEnabled = useSettings((state) => state.values.rest_timer_enabled);
  const prescribed = parseRestSeconds(exercise.details);
  const restSeconds = restEnabled ? prescribed : null;
  const [restNotice, setRestNotice] = useState<string | null>(null);
  const setRest = (enabled: boolean) => {
    setRestNotice(enabled ? REST_ON : null);
    void changeSettings({ rest_timer_enabled: enabled });
  };
  const timer = useRestTimer(restSeconds, active);
  const [notice, setNotice] = useState<string | null>(null);
  // With a large font the main button scrolls with the card, which would be squeezed otherwise.
  const large = useFontScale() >= largeText;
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
    onAction?.();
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
    const done = result.ok || result.reason === 'confirm';
    if (!already && done) onConcluded?.();
    return done;
  };

  const markAll = async () => {
    onAction?.();
    const before = [...draft.checked];
    await draft.setChecks(before.map(() => true));
    if (!(await conclude())) return;
    onMarkedAll?.(async () => {
      sent.current = false;
      const result = await draft.undoCheckAll(before);
      if (!result.ok) return result.reason === 'ignored' ? UNDO_FAILED : UNMARK_MESSAGES[result.reason];
      onUnmarked?.();
      return null;
    });
  };

  const unmark = async () => {
    onAction?.();
    sent.current = false;
    setNotice(null);
    const result = await draft.unmark();
    if (result.ok) {
      AccessibilityInfo.announceForAccessibility(`${exercise.exercise_name}: Não concluído`);
      onUnmarked?.();
    } else if (result.reason !== 'ignored') setNotice(UNMARK_MESSAGES[result.reason]);
  };

  const details = exercise.details ? describeDetails(exercise.details) : '';
  const open = !concluded && !skipped;
  const nextSet = draft.checked.indexOf(false);
  const canUnmark = draft.held || (draft.concluded && !draft.workoutConcluded && draft.status !== 'attention');

  const main = () => {
    if (open && nextSet >= 0) {
      return <Button label={`Concluir série ${nextSet + 1} de ${sets}`} onPress={() => toggle(nextSet)} />;
    }
    // Every set ticked and still not concluded: an invalid load, or a ticked draft that came back (UXS-36).
    if (open) return <Button label="Concluir exercício" onPress={() => void conclude()} disabled={hasInvalidLoad} />;
    if (draft.concluded && draft.dirty) {
      return <Button label="Salvar alteração" onPress={() => void conclude()} disabled={hasInvalidLoad || draft.removing} />;
    }
    if (!onAdvance) return null;
    return <Button label={draft.pendingElsewhere ? 'Próximo exercício' : 'Ver resumo'} onPress={onAdvance} />;
  };

  const footer = (
    <View style={{ gap: spacing.sm, paddingHorizontal: large ? 0 : spacing.lg }}>
      {toast}
      <RestTimer seconds={restSeconds} timer={timer} />
      <View style={[styles.actions, { gap: spacing.sm }]}>
        <Arrow label="Exercício anterior" Icon={ChevronLeft} onPress={onPrevious} />
        <View style={styles.fill}>{main()}</View>
        <Arrow label="Exercício seguinte" Icon={ChevronRight} onPress={onNext} />
      </View>
    </View>
  );

  return (
    <View style={[styles.fill, { gap: spacing.md }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
        {header}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }]}>
          <VideoLinks urls={exercise.urls} active={active}>
            <View style={{ gap: spacing.xs }}>
              <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
                {exercise.exercise_name}
              </Text>
              {details ? <Text style={[typography.body, { color: colors.text }]}>{details}</Text> : null}
              {exercise.category ? <MuscleTag category={exercise.category} /> : null}
            </View>
          </VideoLinks>

          {/* "Não concluído" is the ordinary state and says nothing (UXS-05). */}
          {concluded || skipped || draft.status === 'attention' ? (
            <StatusBadge status={draft.status} concluded={concluded} skipped={draft.skipped} />
          ) : null}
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
            previousDate={shortDay(exercise.last_session_date)}
            onLoadChange={(index, text) => {
              onAction?.();
              void draft.setLoad(index, text);
            }}
            onLoadAllChange={(text) => {
              onAction?.();
              void draft.setAllLoads(text);
            }}
            onToggle={toggle}
            disabled={skipped}
          />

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

          {open && nextSet >= 0 ? (
            <TextAction role="button" label="Marcar todas as séries" onPress={() => void markAll()} disabled={hasInvalidLoad} />
          ) : null}
          {canUnmark ? (
            <TextAction
              role="button"
              label="Desmarcar exercício"
              onPress={() => (draft.held ? draft.release() : void unmark())}
              disabled={!draft.held && (draft.status === 'sending' || draft.removing)}
            />
          ) : null}
        </View>
        {prescribed !== null && !skipped ? (
          // The same choice as in the Perfil, where the student needs it (UXS-07).
          <View style={{ gap: spacing.xs }}>
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel={`Contar descanso (${prescribed} s)`}
              accessibilityState={{ checked: restEnabled }}
              onPress={() => setRest(!restEnabled)}
              style={[styles.restRow, { gap: spacing.md }]}>
              <Text style={[typography.body, styles.fill, { color: colors.text }]}>{`Contar descanso (${prescribed} s)`}</Text>
              <Switch testID="workout-rest-switch" value={restEnabled} onValueChange={setRest} trackColor={{ true: colors.primary }} />
            </Pressable>
            <StatusMessage message={restEnabled ? restNotice : null} tone="success" variant="caption" />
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
  tag: { alignSelf: 'flex-start', borderWidth: 2 },
  tagText: { fontFamily: fonts.textSemibold },
  restRow: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  actions: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
