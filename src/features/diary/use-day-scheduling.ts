import { useCallback, useState } from 'react';

import type { DayDetail } from '@/features/diary/use-day-detail';
import { useToday } from '@/features/home/use-today';
import { useIsOnline } from '@/features/training/connectivity';
import { useCycleTrainings } from '@/features/training/queries';
import { useScheduleTraining } from '@/features/training/use-schedule';
import type { Cycle } from '@/services/endpoints/diary';

export const SCHEDULED_MESSAGE = 'Treino agendado.';
export const NO_CYCLE_MESSAGE = 'Nenhum ciclo ativo neste dia.';
export const PAST_MESSAGE = 'Nenhum treino agendado para este dia.';

export type ScheduleChoice = { cycleId: number; templateId: number };

export type DayScheduling = {
  /**
   * `open` offers the choice, `closed` only says why not (SCHD-17), `unread` is when the cycles could not be read at
   * all, and `loading` shows nothing.
   */
  state: 'loading' | 'unread' | 'closed' | 'open';
  closedText: string;
  /** The active cycles that cover the day, each with its trainings. */
  cycles: Cycle[];
  selected: ScheduleChoice | null;
  online: boolean;
  /** The cycles come from the stored copy, so "Agendar" waits for a read from the server (SCHD-19). */
  stale: boolean;
  busy: boolean;
  /** The last result, which stays on screen when the day reloads with the training (SCHD-13). */
  message: { ok: boolean; text: string } | null;
  onSelect: (choice: ScheduleChoice) => void;
  onSchedule: () => void;
  onRetry: () => void;
};

type Own = { date: string; choice: ScheduleChoice | null; message: DayScheduling['message'] };

/**
 * Scheduling an empty day from the diary (SCHD-10 to SCHD-20). The call, its refusals and the reload of the day, its
 * month and the lists are those of `useScheduleTraining`. `undefined` for a day that has a training and no result to show.
 */
export function useDayScheduling(date: string, detail: DayDetail): DayScheduling | undefined {
  const today = useToday();
  const online = useIsOnline();
  const cycles = useCycleTrainings();
  const { schedule, isPending } = useScheduleTraining();
  const [saved, setSaved] = useState<Own>({ date, choice: null, message: null });
  // The choice and the result belong to one date: another date starts clean.
  const own: Own = saved.date === date ? saved : { date, choice: null, message: null };
  const refetch = detail.status === 'none' || detail.status === 'ready' || detail.status === 'error' ? detail.refetch : undefined;

  const onSelect = useCallback((choice: ScheduleChoice) => setSaved({ date, choice, message: null }), [date]);

  const choice = own.choice;
  const onSchedule = useCallback(async () => {
    if (!choice) return;
    setSaved({ date, choice, message: null });
    const outcome = await schedule({ training_date: date, template_id: choice.templateId, cycle_id: choice.cycleId });
    if (outcome.ok) {
      setSaved({ date, choice: null, message: { ok: true, text: SCHEDULED_MESSAGE } });
    } else if (outcome.reason !== 'busy') {
      setSaved({ date, choice, message: { ok: false, text: outcome.message } });
      // A taken date or a training the server does not offer: the day on screen was behind (SCHD-15).
      if (outcome.reason === 'error' && outcome.code !== 'generic') refetch?.();
    }
  }, [date, choice, schedule, refetch]);

  const base = {
    cycles: [] as Cycle[],
    selected: own.choice,
    online,
    stale: false,
    busy: isPending,
    message: own.message,
    onSelect,
    onSchedule,
    onRetry: () => void cycles.refetch(),
  };
  // A day that has the training only keeps the result of the scheduling that made it (SCHD-13, SCHD-18).
  if (detail.status === 'ready') return own.message ? { ...base, state: 'closed', closedText: '' } : undefined;
  if (detail.status !== 'none') return undefined;

  if (!cycles.data) return { ...base, state: cycles.isError ? 'unread' : 'loading', closedText: '' };
  // A past day is never offered, even inside a cycle (SCHD-17).
  if (date < today) return { ...base, state: 'closed', closedText: PAST_MESSAGE };
  const covering = cycles.data.data.filter((cycle) => cycle.start_date <= date && date <= cycle.end_date);
  if (covering.length === 0) return { ...base, state: 'closed', closedText: NO_CYCLE_MESSAGE };
  // Old data whose reload failed proves nothing about the server now, like the stored copy (SCHD-19).
  const stale = cycles.isError || cycles.data.source === 'cache';
  return { ...base, state: 'open', closedText: '', cycles: covering, stale };
}
