import type { CycleTrainings } from '@/services/endpoints/diary';

/** The training that holds a date. A date holds one (ONE-01). */
export type Occupant = {
  cycleId: number;
  templateId: number;
  name: string;
  /** With records on the server or on this device it cannot be removed (UNSCH-04, UNSCH-05). */
  recorded: boolean;
};

export function occupiedDates(cycles: CycleTrainings, concludedLocally: ReadonlySet<string>): Map<string, Occupant> {
  const occupied = new Map<string, Occupant>();
  for (const cycle of cycles) {
    for (const training of cycle.trainings) {
      for (const { date, has_executions: hasExecutions } of training.scheduled_dates ?? []) {
        occupied.set(date, {
          cycleId: cycle.cycle_id,
          templateId: training.template_id,
          name: training.name,
          recorded: hasExecutions || concludedLocally.has(date),
        });
      }
    }
  }
  return occupied;
}
