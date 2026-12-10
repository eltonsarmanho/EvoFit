import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

import { diaryKeys } from '@/features/diary/queries';
import { SCHEDULE_DRAFTS_KEY } from '@/features/diary/use-day-detail';
import { isOnline } from '@/features/training/connectivity';
import { trainingKeys } from '@/features/training/queries';
import { LOCAL_CONCLUDED_KEY } from '@/features/training/use-local-concluded-dates';
import { AppApiError } from '@/services/api/errors';
import { scheduleTraining, type ScheduleRequest } from '@/services/endpoints/diary';

export const SCHEDULE_MESSAGES = {
  offline: 'Agendar precisa de internet.',
  conflict: 'Já há um treino nesta data. Veja o dia no Diário.',
  unavailable: 'Este treino não está disponível nesta data.',
  generic: 'Não foi possível agendar o treino. Tente de novo.',
} as const;

export type ScheduleOutcome =
  | { ok: true; date: string }
  | { ok: false; reason: 'offline'; message: string }
  | { ok: false; reason: 'error'; code: 'conflict' | 'unavailable' | 'generic'; message: string }
  | { ok: false; reason: 'busy' };

/** What a failed scheduling is, by what the backend answered (SCHD-14 to SCHD-16). */
function failureOf(error: unknown): { code: 'offline' | 'conflict' | 'unavailable' | 'generic'; message: string } {
  if (error instanceof AppApiError) {
    if (error.kind === 'network') return { code: 'offline', message: SCHEDULE_MESSAGES.offline };
    if (error.kind === 'http' && error.status === 409) return { code: 'conflict', message: SCHEDULE_MESSAGES.conflict };
    if (error.kind === 'http' && error.status === 400) return { code: 'unavailable', message: SCHEDULE_MESSAGES.unavailable };
  }
  return { code: 'generic', message: SCHEDULE_MESSAGES.generic };
}

/**
 * Schedules a training for a date (TRAIN-58..63, SCHD-12). It needs the connection and never queues. A tap while a
 * request is in flight is ignored. On success the cycles, the day and its month are fetched again, which also
 * refreshes their stored copies, and on a taken date the cycles are (ONE-06).
 */
export function useScheduleTraining() {
  const client = useQueryClient();
  const inFlight = useRef(false);
  const reloadCycles = () => client.invalidateQueries({ queryKey: trainingKeys.cycleTrainings, refetchType: 'all' });
  // The day was empty: its read, its month and what the device concluded are old now (SCHD-13).
  const reloadDay = (date: string) => {
    return Promise.all([
      reloadCycles(),
      client.invalidateQueries({ queryKey: trainingKeys.exercises(date), refetchType: 'all' }),
      client.invalidateQueries({ queryKey: diaryKeys.calendar(Number(date.slice(0, 4)), Number(date.slice(5, 7))), refetchType: 'all' }),
      client.invalidateQueries({ queryKey: SCHEDULE_DRAFTS_KEY }),
      client.invalidateQueries({ queryKey: LOCAL_CONCLUDED_KEY }),
    ]);
  };
  const mutation = useMutation({
    mutationFn: (request: ScheduleRequest) => scheduleTraining(request),
    networkMode: 'always',
    onSuccess: (_data, request) => reloadDay(request.training_date),
    // A date taken meanwhile: the lists were behind (ONE-06).
    onError: (error) => (error instanceof AppApiError && error.status === 409 ? reloadCycles() : undefined),
  });
  const { mutateAsync } = mutation;

  const schedule = useCallback(
    async (request: ScheduleRequest): Promise<ScheduleOutcome> => {
      if (inFlight.current) return { ok: false, reason: 'busy' };
      if (!isOnline()) return { ok: false, reason: 'offline', message: SCHEDULE_MESSAGES.offline };
      inFlight.current = true;
      try {
        await mutateAsync(request);
        return { ok: true, date: request.training_date };
      } catch (error) {
        const failure = failureOf(error);
        return failure.code === 'offline'
          ? { ok: false, reason: 'offline', message: failure.message }
          : { ok: false, reason: 'error', code: failure.code, message: failure.message };
      } finally {
        inFlight.current = false;
      }
    },
    [mutateAsync],
  );

  return { schedule, isPending: mutation.isPending };
}
