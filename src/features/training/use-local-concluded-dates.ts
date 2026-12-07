import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { sessionManager } from '@/features/auth/session';
import { getLocalDb, getOutbox } from '@/features/training/outbox';
import { concludedDraftCounts } from '@/services/local-store/drafts-repo';

export const LOCAL_CONCLUDED_KEY = ['local-concluded'] as const;
const NO_COUNTS: ReadonlyMap<string, number> = new Map();

/**
 * How many exercises this device concluded per date, of any schedule, sent or not (UNSCH-05, DIARY-40).
 * A read failure is an empty map: the server still refuses the removal with 409.
 */
export function useLocalConcludedCounts(): ReadonlyMap<string, number> {
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey: LOCAL_CONCLUDED_KEY,
    queryFn: async () => {
      try {
        const current = sessionManager.getCurrent();
        if (!current) return NO_COUNTS;
        return await concludedDraftCounts(getLocalDb(), String(current.session.user.id));
      } catch {
        return NO_COUNTS;
      }
    },
    networkMode: 'always',
  });

  useEffect(
    () => getOutbox().subscribe(() => void client.invalidateQueries({ queryKey: LOCAL_CONCLUDED_KEY })),
    [client],
  );

  return data ?? NO_COUNTS;
}

/** Dates with at least one exercise concluded on this device: they have records, finished or not (UNSCH-04). */
export function useLocalConcludedDates(): ReadonlySet<string> {
  const counts = useLocalConcludedCounts();
  return useMemo(() => new Set(counts.keys()), [counts]);
}
