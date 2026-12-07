import { useCallback } from 'react';

import { EDIT_MESSAGES, useMeasurementAction } from '@/features/evolution/use-measurement-action';
import { updateMeasurement, type MeasurementPatch } from '@/services/endpoints/body-composition';

/** Edits a measurement with only the changed fields (ECL-10, ECL-13..15). */
export function useUpdateMeasurement() {
  const { run, pending } = useMeasurementAction(EDIT_MESSAGES.updated, EDIT_MESSAGES.updateFailed);
  const update = useCallback((id: number, patch: MeasurementPatch) => run(id, patch, () => updateMeasurement(id, patch)), [run]);
  return { update, pending };
}
