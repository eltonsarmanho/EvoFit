import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { sessionManager } from '@/features/auth/session';
import { BODY_CACHE_KEY, evolutionKeys } from '@/features/evolution/queries';
import { isOnline } from '@/features/training/connectivity';
import { getLocalDb } from '@/features/training/outbox';
import { AppApiError } from '@/services/api/errors';
import { createMeasurement, type MeasurementRequest } from '@/services/endpoints/body-composition';
import { deleteResponse } from '@/services/local-store/response-cache-repo';

export const MEASUREMENT_MESSAGES = {
  success: 'Medição registrada.',
  offline: 'Registrar precisa de internet.',
  noProfile: 'Seu perfil de aluno ainda não foi criado. Fale com seu treinador.',
  invalid: 'Confira os valores informados.',
  generic: 'Não foi possível registrar a medição. Tente de novo.',
} as const;

export type MeasurementOutcome =
  | { ok: true; message: string }
  | { ok: false; reason: 'offline' | 'no_profile' | 'invalid' | 'error'; message: string }
  | { ok: false; reason: 'busy' };

/**
 * Registers a measurement (EVO-14..17). A plain async function with local state, never `useMutation`: the
 * body values stay out of the query cache (AD-002 by analogy). It needs the connection and never queues; a tap
 * during a call is ignored. The success message is returned only after the 2xx; then the stored copy of the
 * history is dropped (best effort) and the history reloaded without waiting for it.
 */
export function useCreateMeasurement() {
  const client = useQueryClient();
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);

  const register = useCallback(
    async (request: MeasurementRequest): Promise<MeasurementOutcome> => {
      if (inFlight.current) return { ok: false, reason: 'busy' };
      if (!isOnline()) return { ok: false, reason: 'offline', message: MEASUREMENT_MESSAGES.offline };
      inFlight.current = true;
      setPending(true);
      try {
        const current = sessionManager.getCurrent();
        const userId = current ? String(current.session.user.id) : null;
        try {
          await createMeasurement(request);
        } catch (error) {
          const status = error instanceof AppApiError && error.kind === 'http' ? error.status : undefined;
          if (status === 404) return { ok: false, reason: 'no_profile', message: MEASUREMENT_MESSAGES.noProfile };
          if (status === 422) return { ok: false, reason: 'invalid', message: MEASUREMENT_MESSAGES.invalid };
          return { ok: false, reason: 'error', message: MEASUREMENT_MESSAGES.generic };
        }
        // A read still on its way carries the list from before: keep it off the stored copy.
        await client.cancelQueries({ queryKey: evolutionKeys.body });
        if (userId !== null) await deleteResponse(getLocalDb(), userId, BODY_CACHE_KEY).catch(() => undefined);
        // The 2xx already confirmed the save: the reload runs on its own and never holds the button or turns into an error.
        void client.invalidateQueries({ queryKey: evolutionKeys.body, refetchType: 'all' }).catch(() => undefined);
        return { ok: true, message: MEASUREMENT_MESSAGES.success };
      } finally {
        inFlight.current = false;
        setPending(false);
      }
    },
    [client],
  );

  return { register, pending };
}
