import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { sessionManager } from '@/features/auth/session';
import { describeLoad } from '@/features/diary/domain/loads';
import { useCalendarMonth, useExecutions } from '@/features/diary/queries';
import { buildPayload } from '@/features/training/domain/payload';
import { getLocalDb, getOutbox } from '@/features/training/outbox';
import { FREE_ITEM_ID, parseRecord, shownRecord } from '@/features/free-training/domain';
import { isValidIsoDate, useDayExercises } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import type { FreeRecord, CalendarDay, DayExercise } from '@/services/endpoints/diary';
import { getDrafts } from '@/services/local-store/drafts-repo';
import type { DraftRow } from '@/services/local-store/local-db';

/**
 * What the day shows for one exercise. `registered` comes from `exercise-executions`, `pending` from a
 * concluded draft the server has not confirmed; the suggested `weight` is never a load (DIARY-18).
 * `skipped` was left out when the workout was ended: it has a reason (maybe empty) and never a load (SHOW-03).
 * `unknown` means the executions could not be read, so "no load" must not be claimed (DIARY-24).
 */
export type DayLoad =
  | { kind: 'registered'; text: string; sets: number | null }
  | { kind: 'pending'; text: string; sets: number | null }
  | { kind: 'skipped'; reason: string; pending: boolean }
  | { kind: 'none' }
  | { kind: 'unknown' };

export type DayRow = { exercise: DayExercise; load: DayLoad };

type DayDetailBase = { heartRate: CalendarDay | null; refetch: () => void };

export type DayDetail =
  | { status: 'invalid' }
  | { status: 'loading' }
  | ({ status: 'error' } & DayDetailBase)
  | ({ status: 'none' } & DayDetailBase)
  | ({
      status: 'ready';
      scheduleId: number;
      trainingType: string;
      rows: DayRow[];
      /** Only on a free workout, which has no exercises. */
      free?: { record: FreeRecord | null; pending: boolean };
      loadsFailed: boolean;
      source: 'network' | 'cache';
      /** Where the executions came from; `null` when they failed or are missing (no network proof, DUNS-20). */
      executionsSource: 'network' | 'cache' | null;
      fetchedAt: number;
    } & DayDetailBase);

function parseList(text: string): unknown[] | null {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/** The load of a concluded draft the server has not confirmed yet, in the format of the send (DIARY-19). */
function pendingLoad(scheduleId: number, exercise: DayExercise, draft: DraftRow | undefined): DayLoad | null {
  if (!draft || draft.concluded_version <= 0 || draft.saved_version >= draft.concluded_version) return null;
  if (typeof draft.skip_reason === 'string') return { kind: 'skipped', reason: draft.skip_reason, pending: true };
  const loads = parseList(draft.loads);
  const checked = parseList(draft.checked);
  if (!loads || !checked || !loads.every((v) => typeof v === 'string') || !checked.every((v) => typeof v === 'boolean')) {
    return null;
  }
  const payload = buildPayload(scheduleId, exercise, loads as string[], checked as boolean[]);
  return { kind: 'pending', text: describeLoad(payload.actual_weight), sets: payload.sets_completed };
}

function currentUserId(): string | null {
  const current = sessionManager.getCurrent();
  return current ? String(current.session.user.id) : null;
}

export const SCHEDULE_DRAFTS_KEY = ['diary-drafts'] as const;

/** Drafts of the current user for one schedule; a read failure is no drafts. */
function useScheduleDrafts(scheduleId: number | undefined) {
  const client = useQueryClient();
  const userId = currentUserId();
  const key = [...SCHEDULE_DRAFTS_KEY, userId, scheduleId] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<DraftRow[]> => {
      if (userId === null || scheduleId === undefined) return [];
      try {
        return await getDrafts(getLocalDb(), userId, scheduleId);
      } catch {
        return [];
      }
    },
    enabled: scheduleId !== undefined,
    networkMode: 'always',
  });
  useEffect(() => getOutbox().subscribe(() => void client.invalidateQueries({ queryKey: SCHEDULE_DRAFTS_KEY })), [client]);
  return query;
}

/**
 * The day of the diary: workout, registered loads, pending drafts and the heart-rate block
 * (DIARY-15..20, DIARY-24, DIARY-25). The month only feeds the optional heart-rate block.
 */
export function useDayDetail(date: string): DayDetail {
  const valid = isValidIsoDate(date);
  const day = useDayExercises(date);
  const workout = day.data?.status === 'ok' ? day.data : null;
  const scheduleId = workout?.data.schedule_id;
  const executions = useExecutions(scheduleId);
  const drafts = useScheduleDrafts(scheduleId);
  const month = useCalendarMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)), valid);

  if (!valid) return { status: 'invalid' };

  const heartRate = month.data?.data.days.find((entry) => entry.date === date) ?? null;
  const refetch = () => {
    void day.refetch();
    if (scheduleId !== undefined) void executions.refetch();
  };
  const base = { heartRate, refetch };

  if (day.isError) {
    const invalidBody = day.error instanceof AppApiError && day.error.kind === 'invalid_response';
    return invalidBody ? { status: 'none', ...base } : { status: 'error', ...base };
  }
  if (!day.data || (workout && (executions.isPending || drafts.isPending))) return { status: 'loading' };
  if (!workout || (workout.data.exercises.length === 0 && !workout.data.free)) return { status: 'none', ...base };

  if (workout.data.free) {
    const draft = (drafts.data ?? []).find((row) => row.exercise_id === FREE_ITEM_ID);
    const pending = draft !== undefined && draft.concluded_version > draft.saved_version;
    const local = { record: parseRecord(draft?.loads), updatedAt: draft?.updated_at ?? 0, waiting: pending };
    return {
      status: 'ready',
      scheduleId: workout.data.schedule_id,
      trainingType: workout.data.training_type,
      rows: [],
      free: { record: shownRecord(workout.data.free.record, workout.fetchedAt, local), pending },
      loadsFailed: false,
      source: workout.source,
      // It has no executions: the read of the day is the proof of what was recorded (DUNS-20).
      executionsSource: workout.source,
      fetchedAt: workout.fetchedAt,
      ...base,
    };
  }

  const loadsFailed = executions.isError;
  const byExercise = new Map((executions.data?.data ?? []).map((execution) => [execution.exercise_id, execution]));
  const draftOf = new Map((drafts.data ?? []).map((draft) => [draft.exercise_id, draft]));
  const rows: DayRow[] = [...workout.data.exercises]
    .sort((a, b) => a.order - b.order)
    .map((exercise) => {
      const execution = byExercise.get(exercise.id);
      if (execution?.status === 'skipped') {
        return { exercise, load: { kind: 'skipped', reason: execution.skip_reason ?? '', pending: false } };
      }
      if (execution) {
        return {
          exercise,
          load: { kind: 'registered', text: describeLoad(execution.actual_weight), sets: execution.sets_completed ?? null },
        };
      }
      const pending = pendingLoad(workout.data.schedule_id, exercise, draftOf.get(exercise.id));
      return { exercise, load: pending ?? (loadsFailed ? { kind: 'unknown' } : { kind: 'none' }) };
    });

  return {
    status: 'ready',
    scheduleId: workout.data.schedule_id,
    trainingType: workout.data.training_type,
    rows,
    loadsFailed,
    source: workout.source,
    executionsSource: loadsFailed || !executions.data ? null : executions.data.source,
    fetchedAt: workout.fetchedAt,
    ...base,
  };
}
