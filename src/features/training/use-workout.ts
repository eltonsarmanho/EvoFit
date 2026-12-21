import { useEffect, useMemo } from 'react';
import { useStore } from 'zustand';

import { useSession } from '@/features/auth/session';
import {
  draftStore,
  openWorkout,
  refreshWorkout,
  selectAllSaved,
  selectDone,
  selectSkipped,
  selectWorkoutConcluded,
} from '@/features/training/draft-store';
import { getOutbox } from '@/features/training/outbox';
import { useDayExercises } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import type { DayExercise } from '@/services/endpoints/diary';

export type WorkoutStatus = 'loading' | 'ready' | 'none' | 'invalid' | 'offline-empty' | 'error' | 'empty';

export const WORKOUT_MESSAGES = {
  invalid: 'Data inválida.',
  none: 'Nenhum treino agendado para este dia.',
  empty: 'Este treino não tem exercícios.',
  'offline-empty': 'Sem conexão e este treino ainda não foi baixado.',
  error: 'Não foi possível carregar o treino.',
} as const;

const NO_EXERCISES: DayExercise[] = [];

/**
 * The workout of `date` as the screen needs it: the day query, the stored draft and the queue states
 * joined into one status (TRAIN-01..03, TRAIN-10, TRAIN-14, TRAIN-21, TRAIN-22).
 */
export function useWorkout(date: string) {
  const query = useDayExercises(date);
  const userId = useSession((state) => (state.session ? String(state.session.user.id) : null));
  const result = query.data;
  const day = result?.status === 'ok' ? result.data : null;
  const readAt = result?.status === 'ok' ? result.fetchedAt : 0;

  // Hand the server data to the draft store; reopening the same training keeps what is in memory.
  useEffect(() => {
    if (!day || userId === null || day.exercises.length === 0) return;
    void openWorkout({ userId, scheduleId: day.schedule_id, workoutDate: date, exercises: day.exercises, readAt });
  }, [day, userId, date, readAt]);

  // The engine changes queue rows and confirmations: read them again to derive each exercise's state.
  useEffect(() => {
    if (!day) return undefined;
    return getOutbox().subscribe(() => void refreshWorkout());
  }, [day]);

  const opened = useStore(draftStore, (state) => day !== null && state.userId === userId && state.scheduleId === day.schedule_id);
  const done = useStore(draftStore, (state) =>
    // What the card shows as "Concluído" counts, sent or not (TOG-14). A skipped one was not done.
    day === null ? 0 : day.exercises.filter((exercise) => selectDone(state, exercise.id)).length,
  );
  const skipped = useStore(draftStore, (state) =>
    day === null ? 0 : day.exercises.filter((exercise) => selectSkipped(state, exercise.id) !== null).length,
  );
  const concluded = useStore(draftStore, (state) => opened && selectWorkoutConcluded(state));
  const allSaved = useStore(draftStore, (state) => opened && selectAllSaved(state));

  const exercises = useMemo(
    () => (day ? [...day.exercises].sort((a, b) => a.order - b.order || a.id - b.id) : NO_EXERCISES),
    [day],
  );

  let status: WorkoutStatus;
  if (result?.status === 'invalid') status = 'invalid';
  else if (result?.status === 'none') status = 'none';
  else if (query.isError && !result) {
    const { error } = query;
    status = error instanceof AppApiError && error.kind === 'network' ? 'offline-empty' : 'error';
  } else if (!day) status = 'loading';
  else if (day.exercises.length === 0) status = 'empty';
  else status = opened ? 'ready' : 'loading';

  const total = exercises.length;
  return {
    status,
    message: status in WORKOUT_MESSAGES ? WORKOUT_MESSAGES[status as keyof typeof WORKOUT_MESSAGES] : null,
    training: day ? { scheduleId: day.schedule_id, type: day.training_type, date: day.date } : null,
    exercises,
    /** A free workout has no exercises: the screen shows its own form. */
    free: day?.free ? { scheduleId: day.schedule_id, record: day.free.record, readAt } : null,
    source: result?.status === 'ok' ? result.source : null,
    fetchedAt: result?.status === 'ok' ? result.fetchedAt : null,
    progress: { done, total, text: `${done} de ${total} exercícios` },
    allSaved,
    /** Every exercise has a record, done or skipped, sent or not. */
    concluded,
    skipped,
    canSkip: day?.can_skip === true,
    refetch: query.refetch,
  };
}
