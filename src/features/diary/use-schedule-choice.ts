import { useCallback, useState } from 'react';

import type { ScheduleChoice } from '@/features/diary/use-day-scheduling';
import { useIsOnline } from '@/features/training/connectivity';
import { useCycleTrainings } from '@/features/training/queries';
import { SCHEDULE_MESSAGES, useScheduleTraining } from '@/features/training/use-schedule';

export const STALE_MESSAGE = 'A lista de treinos está desatualizada. Atualize para agendar.';

/**
 * Scheduling by one tap away from a day of the calendar (UXS-16, UXS-23, UXS-24). It needs the connection and a list
 * read from the server (UXS-17, SCHD-19). `blocked` says why nothing can be tapped, or null.
 */
export function useScheduleChoice() {
  const online = useIsOnline();
  const cycles = useCycleTrainings();
  const { schedule, isPending } = useScheduleTraining();
  const [selected, setSelected] = useState<ScheduleChoice | null>(null);
  const [error, setError] = useState<string | null>(null);

  const blocked = !online ? SCHEDULE_MESSAGES.offline : cycles.isError || cycles.data?.source === 'cache' ? STALE_MESSAGE : null;

  const pick = useCallback(
    async (date: string, choice: ScheduleChoice): Promise<boolean> => {
      setSelected(choice);
      setError(null);
      const outcome = await schedule({ training_date: date, template_id: choice.templateId, cycle_id: choice.cycleId });
      if (!outcome.ok && outcome.reason !== 'busy') setError(outcome.message);
      return outcome.ok;
    },
    [schedule],
  );
  const clear = useCallback(() => setError(null), []);

  return { pick, clear, selected, error, blocked, busy: isPending, stale: online && blocked !== null, retry: () => void cycles.refetch() };
}
