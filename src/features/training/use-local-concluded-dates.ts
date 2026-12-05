import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { sessionManager } from '@/features/auth/session';
import { getLocalDb, getOutbox } from '@/features/training/outbox';
import { concludedDraftDates } from '@/services/local-store/drafts-repo';

export const LOCAL_CONCLUDED_KEY = ['local-concluded'] as const;
const NO_DATES: ReadonlySet<string> = new Set();

/**
 * Dates with an exercise concluded on this device, of any schedule, sent or not (UNSCH-04, UNSCH-05).
 * A read failure is an empty set: the server still refuses the removal with 409.
 */
export function useLocalConcludedDates(): ReadonlySet<string> {
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey: LOCAL_CONCLUDED_KEY,
    queryFn: async () => {
      try {
        const current = sessionManager.getCurrent();
        if (!current) return NO_DATES;
        return new Set(await concludedDraftDates(getLocalDb(), String(current.session.user.id)));
      } catch {
        return NO_DATES;
      }
    },
    networkMode: 'always',
  });

  useEffect(
    () => getOutbox().subscribe(() => void client.invalidateQueries({ queryKey: LOCAL_CONCLUDED_KEY })),
    [client],
  );

  return data ?? NO_DATES;
}
