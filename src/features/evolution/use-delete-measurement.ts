import { useCallback } from 'react';

import { EDIT_MESSAGES, useMeasurementAction } from '@/features/evolution/use-measurement-action';
import { deleteMeasurement } from '@/services/endpoints/body-composition';

/** Deletes a measurement (ECL-12..15); the confirmation belongs to the screen. */
export function useDeleteMeasurement() {
  const { run, pending } = useMeasurementAction(EDIT_MESSAGES.deleted, EDIT_MESSAGES.deleteFailed);
  const remove = useCallback((id: number) => run(id, null, () => deleteMeasurement(id)), [run]);
  return { remove, pending };
}
