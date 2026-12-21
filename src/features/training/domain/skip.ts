import type { ExecutionPayload } from '@/features/training/domain/payload';
import type { SkipReason } from '@/services/endpoints/diary';

/** The reasons offered to the student, in the order they are shown (SKIP-01). */
export const SKIP_REASON_LABELS: Record<SkipReason, string> = {
  no_time: 'Sem tempo',
  equipment_busy: 'Aparelho ocupado',
  pain: 'Dor',
  other: 'Outro',
};

export const SKIP_REASONS = Object.keys(SKIP_REASON_LABELS) as SkipReason[];

/** "Não feito", followed by the reason when a known one was given. */
export function skippedLabel(reason: string | null | undefined): string {
  const label = reason ? SKIP_REASON_LABELS[reason as SkipReason] : undefined;
  return label ? `Não feito · ${label}` : 'Não feito';
}

/** Body of `POST /diary/exercise-executions` for an exercise left out when the workout was ended (PART-06). */
export function buildSkipPayload(scheduleId: number, exerciseId: number, reason: SkipReason | null): ExecutionPayload {
  return {
    schedule_id: scheduleId,
    exercise_id: exerciseId,
    actual_weight: '',
    sets_completed: 0,
    reps_completed: null,
    notes: null,
    status: 'skipped',
    skip_reason: reason,
  };
}
