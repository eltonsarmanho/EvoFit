import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import type { DayRemoval } from '@/features/diary/components/day-detail';
import { longDate } from '@/features/diary/domain/calendar';
import { removalState, type CyclesInput } from '@/features/diary/domain/removal';
import type { DayDetail } from '@/features/diary/use-day-detail';
import { useIsOnline } from '@/features/training/connectivity';
import { useCycleTrainings } from '@/features/training/queries';
import { useLocalConcludedDates } from '@/features/training/use-local-concluded-dates';
import { REMOVE_MESSAGES, useUnscheduleTraining } from '@/features/training/use-unschedule';

/**
 * Removing the schedule of the day from the diary (DUNS-02..15). The rule and the calls are those of
 * `useUnscheduleTraining`; this only decides the visibility, asks for confirmation and keeps the message.
 * `undefined` while the day is not loaded; on `error` only the result message shows (DUNS-11).
 */
export function useDayRemoval(date: string, detail: DayDetail): DayRemoval | undefined {
  const online = useIsOnline();
  const cycles = useCycleTrainings();
  const localConcluded = useLocalConcludedDates();
  const { unschedule, pendingDate } = useUnscheduleTraining();
  const [message, setMessage] = useState<DayRemoval['message']>(null);
  const reload = useRef<() => void>(() => undefined);
  const trainingType = detail.status === 'ready' ? detail.trainingType : '';
  useEffect(() => {
    reload.current = detail.status === 'ready' || detail.status === 'none' ? detail.refetch : () => undefined;
  });

  const remove = useCallback(async () => {
    setMessage(null);
    const outcome = await unschedule(date);
    if (outcome.ok) setMessage({ ok: true, text: REMOVE_MESSAGES.success });
    else if (outcome.reason !== 'busy') {
      setMessage({ ok: false, text: outcome.message });
      if (outcome.reason === 'conflict' || outcome.reason === 'gone') reload.current();
    }
  }, [date, unschedule]);

  const ask = useCallback(
    () =>
      Alert.alert(
        'Remover agendamento?',
        `O treino ${trainingType} de ${longDate(date)} deixa de estar agendado. Você pode agendar de novo depois.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Remover', style: 'destructive', onPress: () => void remove() },
        ],
        { cancelable: true },
      ),
    [date, trainingType, remove],
  );

  if (detail.status !== 'ready' && detail.status !== 'none' && detail.status !== 'error') return undefined;
  // old data whose reload failed proves nothing about the server now: counts as the stored copy (DUNS-20)
  const input: CyclesInput = cycles.data
    ? { status: 'ok', data: cycles.data.data, source: cycles.isError ? 'cache' : cycles.data.source }
    : { status: cycles.isError ? 'error' : 'loading' };
  const state =
    detail.status !== 'ready'
      ? 'none'
      : // A free record concludes the date even when no active cycle or draft of this device tells it (FREE-15).
        detail.free?.record
        ? 'concluded'
        : removalState(date, detail.rows, input, localConcluded, detail.source, detail.executionsSource);
  return { state, online, busy: pendingDate === date, message, onRemove: ask, onRetry: () => void cycles.refetch() };
}
