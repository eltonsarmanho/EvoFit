import { useMemo } from 'react';

import { doneDates } from '@/features/diary/domain/done-dates';
import { useCycleTrainings } from '@/features/training/queries';
import { useLocalConcludedCounts } from '@/features/training/use-local-concluded-dates';

/**
 * The dates with every exercise concluded, by the server or on this device (DIARY-06, DIARY-40). `null` while
 * `cycle-trainings` cannot say, on failure included, so the calendar shows no mark and no error (DIARY-13).
 */
export function useDoneDates(): ReadonlySet<string> | null {
  const cycles = useCycleTrainings();
  const local = useLocalConcludedCounts();
  const data = cycles.data?.data;
  return useMemo(() => doneDates(data, local), [data, local]);
}
