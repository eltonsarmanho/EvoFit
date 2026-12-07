import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { sessionManager } from '@/features/auth/session';
import { PROFILE_CACHE_KEY, profileKeys } from '@/features/profile/queries';
import type { Sourced } from '@/features/training/queries';
import { getLocalDb } from '@/features/training/outbox';
import { type Profile, type ProfilePatch, updateProfile } from '@/services/endpoints/profile';
import { deleteResponse } from '@/services/local-store/response-cache-repo';

/**
 * Saves the changed fields (PROF-02, PROF-05). A plain async function with local state, never `useMutation`:
 * personal data stays out of the mutation cache. `true` only after the 2xx, when the new values show at once
 * and the stored copy is dropped. A tap during a call is ignored.
 */
export function useSaveProfile() {
  const client = useQueryClient();
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);

  const save = useCallback(
    async (patch: ProfilePatch): Promise<boolean | null> => {
      const current = sessionManager.getCurrent();
      if (inFlight.current || !current) return null;
      inFlight.current = true;
      setPending(true);
      try {
        const saved = await updateProfile(patch);
        // Another student signed in meanwhile: nothing of this answer is theirs.
        if (sessionManager.getCurrent()?.generation !== current.generation) return null;
        // A read still on its way carries the values from before.
        await client.cancelQueries({ queryKey: profileKeys.data });
        client.setQueryData<Sourced<Profile>>(profileKeys.data, (old) =>
          // The server just answered with these values, so they are no longer the old copy.
          old ? { source: 'network', fetchedAt: Date.now(), data: { ...old.data, ...saved } } : old,
        );
        const { user } = current.session;
        sessionManager.updateUser(current.generation, { ...user, name: saved.name });
        await deleteResponse(getLocalDb(), String(user.id), PROFILE_CACHE_KEY).catch(() => undefined);
        void client.invalidateQueries({ queryKey: profileKeys.data }).catch(() => undefined);
        return true;
      } catch {
        return false;
      } finally {
        inFlight.current = false;
        setPending(false);
      }
    },
    [client],
  );

  return { save, pending };
}
