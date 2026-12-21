import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useStore } from 'zustand';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { UndoToast } from '@/components/ui/undo-toast';
import { useReduceMotion } from '@/components/ui/use-reduce-motion';
import { FreeWorkout } from '@/features/free-training/components/free-workout';
import { ExerciseBars } from '@/features/training/components/exercise-bars';
import { ExerciseCard } from '@/features/training/components/exercise-card';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { ProgressBar } from '@/features/training/components/progress-bar';
import { WorkoutSummary } from '@/features/training/components/workout-summary';
import { setCount } from '@/features/training/domain/loads';
import { nextPending } from '@/features/training/domain/next-pending';
import {
  closeWorkout,
  draftStore,
  finishWorkout,
  SAVE_ERROR,
  selectConcluded,
  selectDone,
  selectSkipped,
} from '@/features/training/draft-store';
import { useWorkout } from '@/features/training/use-workout';
import type { DayExercise, SkipReason } from '@/services/endpoints/diary';
import { largeText } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

/** The tick of the last set is seen before the screen moves on (NEXT-08). */
const ADVANCE_MS = 450;
const SUMMARY = 'summary';
const ATTENTION_MESSAGE = 'Resolva antes o exercício que não pôde ser salvo.';

type Reasons = Partial<Record<number, SkipReason>>;

const pad = (value: number) => String(value).padStart(2, '0');

/** `dd/mm/aaaa hh:mm` in the device's time zone. */
function formatDateTime(epochMs: number): string {
  const date = new Date(epochMs);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The last page: it reads the drafts by itself, so typing a load does not redraw the whole pager. */
function SummaryPage({
  exercises,
  ...props
}: { exercises: DayExercise[] } & Omit<ComponentProps<typeof WorkoutSummary>, 'exercises' | 'blocked'>) {
  const items = useStore(draftStore, (state) => state.items);
  // Read so that a held conclusion shows as done.
  useStore(draftStore, (state) => state.held);
  const state = draftStore.getState();
  return (
    <WorkoutSummary
      {...props}
      blocked={exercises.some((exercise) => items[exercise.id]?.outbox === 'attention')}
      exercises={exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.exercise_name,
        done: selectDone(state, exercise.id),
        ticked: items[exercise.id]?.checked.filter(Boolean).length ?? 0,
        sets: setCount(exercise),
      }))}
    />
  );
}

export default function TrainingRoute() {
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const date = (Array.isArray(params.date) ? params.date[0] : params.date) ?? '';
  const workout = useWorkout(date);
  const queryClient = useQueryClient();
  const { colors, spacing, typography } = useTheme();
  const { width } = useWindowDimensions();
  // With a large font the progress and the navigation scroll with the card, which would be squeezed otherwise.
  const large = useFontScale() >= largeText;
  const focused = useIsFocused();
  const reduceMotion = useReduceMotion();

  const listRef = useRef<FlatList<DayExercise | typeof SUMMARY>>(null);
  const [index, setIndex] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const [reasons, setReasons] = useState<Reasons>({});
  const [finishing, setFinishing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // "Marcar todas as séries" stays undoable until the student does something else (UXS-06).
  const [undoable, setUndoable] = useState<{ text: string; undo?: () => Promise<string | null>; id: number } | null>(null);
  const dismissUndo = useCallback(() => setUndoable(null), []);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelMove = useCallback(() => {
    if (wait.current !== null) clearTimeout(wait.current);
    wait.current = null;
  }, []);
  useEffect(() => cancelMove, [cancelMove]);
  // Concluded is shown at once, sent or not (PART-11).
  const finished = workout.status === 'ready' && workout.concluded && !reviewing;
  useEffect(() => {
    if (finished) AccessibilityInfo.announceForAccessibility('Treino concluído');
  }, [finished]);

  // Leaving the screen forgets the open workout; the stored draft stays on the device.
  useEffect(() => closeWorkout, []);
  // A finished workout that changes again goes back to the cards (state adjusted during render, not in an effect).
  const [wasConcluded, setWasConcluded] = useState(workout.concluded);
  if (wasConcluded !== workout.concluded) {
    setWasConcluded(workout.concluded);
    if (!workout.concluded) setReviewing(false);
  }

  // The summary is the page after the last exercise (PART-01).
  const total = workout.exercises.length;
  const current = Math.min(index, total);
  const pages: (DayExercise | typeof SUMMARY)[] = [...workout.exercises, SUMMARY];

  const goTo = useCallback(
    (target: number) => {
      if (target < 0 || target > total) return;
      setIndex(target);
      listRef.current?.scrollToIndex({ index: target, animated: !reduceMotion });
    },
    [total, reduceMotion],
  );

  // A move of the student wins over the automatic one (NEXT-09).
  const move = (target: number) => {
    cancelMove();
    dismissUndo();
    goTo(target);
  };
  const positionOf = (id: number) => workout.exercises.findIndex((exercise) => exercise.id === id);
  // Read so that the segments follow each conclusion.
  const drafts = useStore(draftStore, (state) => state.items);
  const held = useStore(draftStore, (state) => state.held);

  /** The next exercise without a record, or the summary. */
  const nextOpen = (exercise: DayExercise): number => {
    const state = draftStore.getState();
    const open = workout.exercises.map((item) => !selectDone(state, item.id) && selectSkipped(state, item.id) === null);
    return nextPending(open, positionOf(exercise.id)) ?? total;
  };

  const undo = async () => {
    cancelMove();
    const offered = undoable;
    if (!offered?.undo) return;
    setUndoable(null);
    const refused = await offered.undo();
    if (refused) setUndoable({ id: offered.id, text: refused });
    else goTo(positionOf(offered.id));
  };

  const onConcluded = (exercise: DayExercise) => {
    cancelMove();
    setProblem(null);
    wait.current = setTimeout(() => {
      wait.current = null;
      const state = draftStore.getState();
      // Unmarked during the wait: there is nothing to move away from.
      if (state.held !== exercise.id && !selectConcluded(state, exercise.id)) return;
      const next = nextOpen(exercise);
      goTo(next);
      // Nothing on screen says it moved, so the screen reader is told where to (NEXT-04).
      const where = next === total ? 'resumo do treino' : workout.exercises[next].exercise_name;
      AccessibilityInfo.announceForAccessibilityWithOptions(`Próximo: ${where}.`, { queue: true });
    }, ADVANCE_MS);
  };

  const finish = async () => {
    setFinishing(true);
    setProblem(null);
    cancelMove();
    const result = await finishWorkout(reasons);
    setFinishing(false);
    if (result.ok) {
      setReasons({});
      setReviewing(false);
    } else if (result.reason === 'invalid') {
      const exercise = workout.exercises[positionOf(result.exerciseId)];
      setProblem(`Corrija a carga de ${exercise.exercise_name} antes de encerrar.`);
      goTo(positionOf(result.exerciseId));
    } else {
      setProblem(result.reason === 'attention' ? ATTENTION_MESSAGE : (draftStore.getState().saveError ?? SAVE_ERROR));
    }
  };

  // Every block pads itself horizontally: the pager must span the full screen width to page correctly.
  // The native bar covers the top inset (NAV-23); leaving needs no dialog, the drafts stay on the device (NAV-22).
  // "Encerrar" goes to the summary from any exercise of a workout still open (UXS-09).
  const ending = workout.status === 'ready' && !workout.free && !finished && !workout.concluded && current < total;
  const shell = (children: ReactNode) => (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader
        title={workout.training?.type ?? 'Treino'}
        parent="/"
        backTitle="Voltar"
        action={ending ? <TextAction role="button" label="Encerrar" onPress={() => move(total)} /> : undefined}
      />
      <View style={[styles.fill, { paddingVertical: spacing.lg, gap: spacing.md }]}>{children}</View>
    </SafeAreaView>
  );
  const side = { paddingHorizontal: spacing.lg };

  if (workout.status === 'loading') {
    return shell(
      <View style={[styles.center, side]}>
        <ActivityIndicator accessibilityLabel="Carregando treino" color={colors.primary} size="large" />
      </View>,
    );
  }

  const stale =
    workout.source === 'cache' && workout.fetchedAt !== null ? (
      <Text style={[typography.caption, { color: colors.textMuted }]}>{`Dados de ${formatDateTime(workout.fetchedAt)}`}</Text>
    ) : null;

  if (workout.free) {
    return shell(
      <>
        {stale ? <View style={side}>{stale}</View> : null}
        <FreeWorkout date={date} day={workout.free} />
      </>,
    );
  }

  if (workout.status !== 'ready') {
    const canRetry = workout.status === 'error' || workout.status === 'offline-empty';
    return shell(
      <ScrollView contentContainerStyle={[styles.state, side, { gap: spacing.lg }]}>
        <Text accessibilityRole="alert" style={[typography.body, styles.message, { color: colors.text }]}>
          {workout.message}
        </Text>
        {canRetry ? <Button label="Tentar de novo" onPress={() => void workout.refetch()} /> : null}
      </ScrollView>,
    );
  }

  if (finished) {
    const left = workout.skipped;
    return shell(
      <ScrollView contentContainerStyle={[styles.state, side, { gap: spacing.lg }]}>
        <Text accessibilityRole="header" style={[typography.title, styles.message, { color: colors.text }]}>
          Treino concluído
        </Text>
        {left > 0 ? (
          <Text style={[typography.body, styles.message, { color: colors.text }]}>
            {left === 1 ? '1 exercício ficou como não feito.' : `${left} exercícios ficaram como não feitos.`}
          </Text>
        ) : null}
        {workout.allSaved ? null : (
          <Text style={[typography.caption, styles.message, { color: colors.warning }]}>Pendente de envio</Text>
        )}
        <ProgressBar done={workout.progress.done} total={workout.progress.total} />
        <Button label="Revisar exercícios" onPress={() => setReviewing(true)} />
      </ScrollView>,
    );
  }

  const status = (
    <ExerciseBars
      current={current}
      onSelect={move}
      exercises={workout.exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.exercise_name,
        done: drafts[exercise.id] !== undefined && selectDone({ ...draftStore.getState(), items: drafts, held }, exercise.id),
      }))}
    />
  );
  return shell(
    <>
      <View style={[side, { gap: spacing.md }]}>
        <OfflineBanner />
        {stale}
        {large ? null : status}
      </View>

      <FlatList
        ref={listRef}
        testID="exercise-pager"
        style={styles.fill}
        data={pages}
        keyExtractor={(item) => (item === SUMMARY ? SUMMARY : String(item.id))}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, position) => ({ length: width, offset: width * position, index: position })}
        onScrollBeginDrag={() => {
          cancelMove();
          dismissUndo();
        }}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          setIndex(Math.min(Math.max(next, 0), total));
        }}
        renderItem={({ item, index: position }) => (
          // The pages out of view are hidden from the screen reader, which would read repeated names.
          <View
            testID={`exercise-page-${position}`}
            style={{ width }}
            accessibilityElementsHidden={position !== current}
            importantForAccessibility={position === current ? 'auto' : 'no-hide-descendants'}>
            {item === SUMMARY ? (
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[side, { gap: spacing.md }]}>
                {large ? status : null}
                <SummaryPage
                  exercises={workout.exercises}
                  concluded={workout.concluded}
                  canSkip={workout.canSkip}
                  busy={finishing}
                  message={problem}
                  reasons={reasons}
                  onReason={(id, reason) => setReasons((chosen) => ({ ...chosen, [id]: reason ?? undefined }))}
                  onOpen={(id) => move(positionOf(id))}
                  onBack={() => {
                    const state = draftStore.getState();
                    const first = workout.exercises.findIndex((exercise) => !selectDone(state, exercise.id));
                    move(first < 0 ? total - 1 : first);
                  }}
                  onFinish={() => void finish()}
                />
              </ScrollView>
            ) : (
              <ExerciseCard
                exercise={item}
                onUnmarked={() => void queryClient.invalidateQueries()}
                onConcluded={() => onConcluded(item)}
                active={position === current && focused}
                onPrevious={position > 0 ? () => move(position - 1) : undefined}
                onNext={() => move(position + 1)}
                onAdvance={() => move(nextOpen(item))}
                onAction={() => {
                  cancelMove();
                  dismissUndo();
                }}
                onMarkedAll={(take) => setUndoable({ id: item.id, text: `${item.exercise_name}: todas as séries marcadas.`, undo: take })}
                header={large ? status : null}
                notice={position === current && undoable ? <UndoToast message={undoable.text} onUndo={undoable.undo ? () => void undo() : undefined} /> : null}
              />
            )}
          </View>
        )}
      />

      {undoable && current === total ? (
        <View style={side}>
          <UndoToast message={undoable.text} onUndo={undoable.undo ? () => void undo() : undefined} />
        </View>
      ) : null}

      {problem && current !== total ? (
        <View style={side}>
          <StatusMessage message={problem} tone="danger" variant="caption" />
        </View>
      ) : null}
    </>,
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center' },
  state: { flexGrow: 1, justifyContent: 'center' },
  message: { textAlign: 'center' },
});
