import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { SCHEDULE_DRAFTS_KEY } from '@/features/diary/use-day-detail';
import { calendarCacheKey, diaryKeys } from '@/features/diary/queries';
import { sessionManager } from '@/features/auth/session';
import { isOnline } from '@/features/training/connectivity';
import { getLocalDb } from '@/features/training/outbox';
import { exercisesCacheKey, trainingKeys } from '@/features/training/queries';
import { LOCAL_CONCLUDED_KEY } from '@/features/training/use-local-concluded-dates';
import { AppApiError } from '@/services/api/errors';
import { unscheduleTraining } from '@/services/endpoints/diary';
import { concludedDraftDates, deleteUnconcludedDraftsOnDate } from '@/services/local-store/drafts-repo';
import { deleteResponse } from '@/services/local-store/response-cache-repo';

export const REMOVE_MESSAGES = {
  success: 'Agendamento removido.',
  offline: 'Remover precisa de internet.',
  conflict: 'Este treino já tem cargas registradas e não pode ser desagendado.',
  gone: 'Este dia já não tem treino agendado.',
  generic: 'Não foi possível remover o agendamento. Tente de novo.',
} as const;

export type UnscheduleOutcome =
  | { ok: true }
  | { ok: false; reason: 'offline' | 'conflict' | 'gone' | 'error'; message: string }
  | { ok: false; reason: 'busy' };

function currentUserId(): string | null {
  const current = sessionManager.getCurrent();
  return current ? String(current.session.user.id) : null;
}

/** True when this device holds a concluded exercise of `date`; a failed read counts as no (the server still answers 409). */
async function concludedOnDevice(userId: string | null, date: string): Promise<boolean> {
  if (userId === null) return false;
  try {
    return (await concludedDraftDates(getLocalDb(), userId)).includes(date);
  } catch {
    return false;
  }
}

/**
 * Removes the schedule of a date (UNSCH-07..13). It needs the connection and never queues. The device is
 * checked first, the server still refuses with 409 (AD-005). Nothing stored locally is touched before the
 * server confirms; the cleanup afterwards is best effort, and the month of the date (diary calendar) is
 * reloaded after its stored copy is dropped (DUNS-16). A tap during a call is ignored.
 */
export function useUnscheduleTraining() {
  const client = useQueryClient();
  const inFlight = useRef(false);
  const [pendingDate, setPendingDate] = useState<string | null>(null);

  const unschedule = useCallback(
    async (date: string): Promise<UnscheduleOutcome> => {
      if (inFlight.current) return { ok: false, reason: 'busy' };
      if (!isOnline()) return { ok: false, reason: 'offline', message: REMOVE_MESSAGES.offline };
      inFlight.current = true;
      setPendingDate(date);
      const year = Number(date.slice(0, 4));
      const month = Number(date.slice(5, 7));
      const reloadCycles = () => client.invalidateQueries({ queryKey: trainingKeys.cycleTrainings, refetchType: 'all' });
      try {
        const userId = currentUserId();
        if (await concludedOnDevice(userId, date)) {
          return { ok: false, reason: 'conflict', message: REMOVE_MESSAGES.conflict };
        }
        try {
          await unscheduleTraining(date);
        } catch (error) {
          const status = error instanceof AppApiError && error.kind === 'http' ? error.status : undefined;
          if (status === 409) {
            await reloadCycles();
            return { ok: false, reason: 'conflict', message: REMOVE_MESSAGES.conflict };
          }
          if (status === 404) {
            await reloadCycles();
            return { ok: false, reason: 'gone', message: REMOVE_MESSAGES.gone };
          }
          return { ok: false, reason: 'error', message: REMOVE_MESSAGES.generic };
        }
        if (userId !== null) {
          const db = getLocalDb;
          // best effort, each on its own: the schedule is already gone on the server
          const cleanups = [
            async () => deleteUnconcludedDraftsOnDate(db(), userId, date),
            async () => deleteResponse(db(), userId, exercisesCacheKey(date)),
            async () => deleteResponse(db(), userId, calendarCacheKey(year, month)),
          ];
          for (const cleanup of cleanups) await cleanup().catch(() => undefined);
        }
        client.removeQueries({ queryKey: trainingKeys.exercises(date) });
        await Promise.all([
          reloadCycles(),
          client.invalidateQueries({ queryKey: diaryKeys.calendar(year, month), refetchType: 'all' }),
          client.invalidateQueries({ queryKey: SCHEDULE_DRAFTS_KEY }),
          client.invalidateQueries({ queryKey: ['available'], refetchType: 'all' }),
          client.invalidateQueries({ queryKey: LOCAL_CONCLUDED_KEY }),
        ]);
        return { ok: true };
      } finally {
        inFlight.current = false;
        setPendingDate(null);
      }
    },
    [client],
  );

  return { unschedule, pendingDate };
}
