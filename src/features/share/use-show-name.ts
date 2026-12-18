import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session';
import { getLocalDb } from '@/features/training/outbox';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

/** Row of `response_cache` with the choice of showing the name on the art. */
export const SHOW_NAME_KEY = 'share:show-name';

/**
 * The choice stays on the device, per student (SHARE-11). `value` is null until it was read, so the art is never
 * drawn with a name the student had hidden.
 */
export function useShowName(): { value: boolean | null; save: (show: boolean) => void } {
  const userId = useSession((state) => (state.status === 'authenticated' ? String(state.session.user.id) : null));
  const client = useQueryClient();
  const key = ['share-show-name', userId];
  const stored = useQuery({
    queryKey: key,
    queryFn: async () => (await getResponse(getLocalDb(), userId!, SHOW_NAME_KEY).catch(() => null))?.body !== false,
    enabled: userId !== null,
    networkMode: 'always',
  });
  const save = (show: boolean) => {
    if (userId === null) return;
    client.setQueryData(key, show);
    void putResponse(getLocalDb(), userId, SHOW_NAME_KEY, show, Date.now()).catch(() => undefined);
  };
  return { value: stored.data ?? null, save };
}
