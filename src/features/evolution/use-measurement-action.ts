import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { sessionManager } from '@/features/auth/session';
import { applyChange } from '@/features/evolution/domain/body';
import { BODY_CACHE_KEY, evolutionKeys } from '@/features/evolution/queries';
import { isOnline } from '@/features/training/connectivity';
import { getLocalDb } from '@/features/training/outbox';
import type { Sourced } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import type { BodyHistory, MeasurementPatch } from '@/services/endpoints/body-composition';
import { deleteResponse } from '@/services/local-store/response-cache-repo';

export const EDIT_MESSAGES = {
  updated: 'Medição atualizada.',
  deleted: 'Medição excluída.',
  offline: 'Editar e excluir precisam de internet.',
  missing: 'Esta medição não existe mais. Atualize a lista.',
  invalid: 'Confira os valores informados.',
  updateFailed: 'Não foi possível salvar as alterações. Tente de novo.',
  deleteFailed: 'Não foi possível excluir a medição. Tente de novo.',
} as const;

export type MeasurementActionOutcome =
  | { ok: true; message: string }
  | { ok: false; reason: 'offline' | 'missing' | 'invalid' | 'error'; message: string }
  | { ok: false; reason: 'busy' };

/**
 * One change of a stored measurement, edit or delete (ECL-10, ECL-12..15). A plain async function with local
 * state, never `useMutation`: the body values stay out of the query cache. It needs the connection and never
 * queues; a tap during a call is ignored. The success message is returned only after the 2xx, and the list on
 * screen takes the change then, so a reload that fails cannot show the old row. After the 2xx, and
 * after a 404 (the measurement is gone), the stored copy of the history is dropped (best effort) and the
 * history reloaded without waiting for it.
 */
export function useMeasurementAction(success: string, failure: string) {
  const client = useQueryClient();
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async (id: number, patch: MeasurementPatch | null, call: () => Promise<void>): Promise<MeasurementActionOutcome> => {
      if (inFlight.current) return { ok: false, reason: 'busy' };
      if (!isOnline()) return { ok: false, reason: 'offline', message: EDIT_MESSAGES.offline };
      inFlight.current = true;
      setPending(true);
      try {
        const current = sessionManager.getCurrent();
        const userId = current ? String(current.session.user.id) : null;
        const reload = async (change?: MeasurementPatch | null) => {
          // A read still on its way carries the list from before: keep it off the screen and the stored copy.
          await client.cancelQueries({ queryKey: evolutionKeys.body });
          if (change !== undefined) {
            client.setQueryData<Sourced<BodyHistory>>(
              evolutionKeys.body,
              (read) => read && { ...read, data: applyChange(read.data, id, change) },
            );
          }
          if (userId !== null) await deleteResponse(getLocalDb(), userId, BODY_CACHE_KEY).catch(() => undefined);
          void client.invalidateQueries({ queryKey: evolutionKeys.body, refetchType: 'all' }).catch(() => undefined);
        };
        try {
          await call();
        } catch (error) {
          const status = error instanceof AppApiError && error.kind === 'http' ? error.status : undefined;
          if (status === 404) {
            await reload();
            return { ok: false, reason: 'missing', message: EDIT_MESSAGES.missing };
          }
          if (status === 422) return { ok: false, reason: 'invalid', message: EDIT_MESSAGES.invalid };
          return { ok: false, reason: 'error', message: failure };
        }
        await reload(patch);
        return { ok: true, message: success };
      } finally {
        inFlight.current = false;
        setPending(false);
      }
    },
    [client, success, failure],
  );

  return { run, pending };
}
