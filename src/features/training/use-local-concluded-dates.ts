import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { sessionManager } from '@/features/auth/session';
import { getLocalDb, getOutbox } from '@/features/training/outbox';
import { trainingKeys } from '@/features/training/queries';
import { concludedDraftCounts, concludedDraftDates } from '@/services/local-store/drafts-repo';

export const LOCAL_CONCLUDED_KEY = ['local-concluded'] as const;
const NOTHING: { dates: ReadonlySet<string>; unsent: ReadonlyMap<string, number> } = { dates: new Set(), unsent: new Map() };

/** A read failure is nothing local: the server still refuses the removal with 409. */
function useLocalConcluded() {
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey: LOCAL_CONCLUDED_KEY,
    queryFn: async () => {
      try {
        const current = sessionManager.getCurrent();
        if (!current) return NOTHING;
        const user = String(current.session.user.id);
        const [dates, unsent] = await Promise.all([
          concludedDraftDates(getLocalDb(), user),
          concludedDraftCounts(getLocalDb(), user),
        ]);
        return { dates: new Set(dates), unsent };
      } catch {
        return NOTHING;
      }
    },
    networkMode: 'always',
  });

  useEffect(
    () => getOutbox().subscribe(() => void client.invalidateQueries({ queryKey: LOCAL_CONCLUDED_KEY })),
    [client],
  );

  return data ?? NOTHING;
}

/**
 * Exercises this device concluded per date with records still to send (DIARY-40). When a date is fully sent,
 * `cycle-trainings` is read again so the server's conclusion takes over.
 */
export function useLocalConcludedCounts(): ReadonlyMap<string, number> {
  const client = useQueryClient();
  const { unsent } = useLocalConcluded();
  const before = useRef(unsent);

  useEffect(() => {
    const sent = [...before.current.keys()].some((date) => !unsent.has(date));
    before.current = unsent;
    if (sent) void client.invalidateQueries({ queryKey: trainingKeys.cycleTrainings });
  }, [client, unsent]);

  return unsent;
}

/** Dates with at least one exercise concluded on this device, sent or not: they have records (UNSCH-04, UNSCH-05). */
export function useLocalConcludedDates(): ReadonlySet<string> {
  return useLocalConcluded().dates;
}
