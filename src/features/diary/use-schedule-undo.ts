import { useCallback, useState } from 'react';

import { formatDate } from '@/features/evolution/domain/format';
import { useUnscheduleTraining } from '@/features/training/use-unschedule';

export const UNDONE_MESSAGE = 'Agendamento desfeito.';

type Notice = { message: string; onUndo?: () => void };

/**
 * The notice after a one-tap scheduling, with "Desfazer" (UXS-20, UXS-37). Undoing is the removal of a schedule, with
 * the same rule (AD-005): a refusal is said and what is stored stays. The notice goes with the next action.
 */
export function useScheduleUndo() {
  const { unschedule } = useUnscheduleTraining();
  const [notice, setNotice] = useState<{ message: string; date?: string } | null>(null);

  const undo = useCallback(
    async (date: string) => {
      setNotice(null);
      const outcome = await unschedule(date);
      if (outcome.ok) setNotice({ message: UNDONE_MESSAGE });
      else if (outcome.reason !== 'busy') setNotice({ message: outcome.message });
    },
    [unschedule],
  );

  const scheduled = useCallback((date: string, name: string) => setNotice({ message: `${name}: ${formatDate(date)}.`, date }), []);
  const dismiss = useCallback(() => setNotice(null), []);
  const date = notice?.date;
  const shown: Notice | null = notice ? { message: notice.message, onUndo: date ? () => void undo(date) : undefined } : null;

  return { notice: shown, scheduled, dismiss };
}
