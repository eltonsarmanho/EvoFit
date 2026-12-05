import type { DraftRow, OutboxRow } from '@/services/local-store/local-db';

export type ExerciseStatus = 'not_done' | 'pending' | 'sending' | 'saved' | 'attention';

/**
 * Derived from stored facts only, never from a flag set by a tap (TRAIN-27): an outbox row decides;
 * otherwise "saved" needs a server-confirmed version and no edits since (TRAIN-15).
 */
export function exerciseStatus(input: {
  outboxRow: Pick<OutboxRow, 'status'> | null;
  draft: Pick<DraftRow, 'saved_version' | 'dirty'> | null;
}): ExerciseStatus {
  if (input.outboxRow) return input.outboxRow.status;
  const { draft } = input;
  if (draft && draft.saved_version > 0 && draft.dirty === 0) return 'saved';
  return 'not_done';
}
