import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

import { isOnline } from '@/features/training/connectivity';
import { trainingKeys } from '@/features/training/queries';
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
  | { ok: false; reason: 'offline' | 'error'; message: string }
  | { ok: false; reason: 'busy' };

/** Message of a failed scheduling by what the backend answered (TRAIN-59..61). */
function messageFor(error: unknown): string {
  if (error instanceof AppApiError) {
    if (error.kind === 'network') return SCHEDULE_MESSAGES.offline;
    if (error.kind === 'http' && error.status === 409) return SCHEDULE_MESSAGES.conflict;
    if (error.kind === 'http' && error.status === 400) return SCHEDULE_MESSAGES.unavailable;
  }
  return SCHEDULE_MESSAGES.generic;
}

/**
 * Schedules a training for a date (TRAIN-58..63). It needs the connection and never queues. A tap while a
 * request is in flight is ignored. On success, and on a taken date, the cycle and availability lists are
 * fetched again, which also refreshes their stored copies.
 */
export function useScheduleTraining() {
  const client = useQueryClient();
  const inFlight = useRef(false);
  const reload = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: trainingKeys.cycleTrainings, refetchType: 'all' }),
      client.invalidateQueries({ queryKey: ['available'], refetchType: 'all' }),
    ]);
  const mutation = useMutation({
    mutationFn: (request: ScheduleRequest) => scheduleTraining(request),
    networkMode: 'always',
    onSuccess: reload,
    // A date taken meanwhile: the lists were behind (ONE-06).
    onError: (error) => (error instanceof AppApiError && error.status === 409 ? reload() : undefined),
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
        return { ok: false, reason: 'error', message: messageFor(error) };
      } finally {
        inFlight.current = false;
      }
    },
    [mutateAsync],
  );

  return { schedule, isPending: mutation.isPending };
}
