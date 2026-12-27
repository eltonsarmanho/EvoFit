import { useState } from 'react';

import { shiftMonth } from '@/features/diary/domain/calendar';
import { trainingLine } from '@/features/diary/domain/training-line';
import { useCalendarMonth } from '@/features/diary/queries';
import { localIsoDate } from '@/features/training/domain/dates';
import type { CycleTraining } from '@/services/endpoints/diary';

/** The line of each training of a list, with the zones of this month and the one before (UXS-18). */
export function useTrainingLine(): (training: CycleTraining) => string {
  // Read once per mount: a render stays pure.
  const [today] = useState(() => localIsoDate(new Date()));
  const current = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  const previous = shiftMonth(current, -1);
  const thisMonth = useCalendarMonth(current.year, current.month);
  const lastMonth = useCalendarMonth(previous.year, previous.month);

  const zones = new Map<string, string>();
  for (const day of [...(lastMonth.data?.data.days ?? []), ...(thisMonth.data?.data.days ?? [])]) {
    if (day.intensity_zone) zones.set(day.date, day.intensity_zone);
  }
  return (training) => trainingLine(training, today, zones);
}
