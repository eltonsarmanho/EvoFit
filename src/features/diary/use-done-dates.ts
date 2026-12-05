import { useMemo } from 'react';

import { doneDates } from '@/features/diary/domain/done-dates';
import { useCycleTrainings } from '@/features/training/queries';
import { useLocalConcludedDates } from '@/features/training/use-local-concluded-dates';

/**
 * Concluded dates: the server's `has_executions` united with the dates concluded on this device
 * (DIARY-06). `null` while `cycle-trainings` has no `scheduled_dates`, on failure included, so the
 * calendar shows no mark and no error (DIARY-13).
 */
export function useDoneDates(): ReadonlySet<string> | null {
  const cycles = useCycleTrainings();
  const local = useLocalConcludedDates();
  const data = cycles.data?.data;
  return useMemo(() => doneDates(data, local), [data, local]);
}
