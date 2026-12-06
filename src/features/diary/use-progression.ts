import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { runLimited } from '@/features/diary/domain/concurrency';
import { describeLoad, formatVariation, topLoad } from '@/features/diary/domain/loads';
import { executionsCacheKey } from '@/features/diary/queries';
import { exercisesCacheKey, readThrough } from '@/features/training/queries';
import {
  dayExercisesSchema,
  executionsSchema,
  getDayExercises,
  getExecutions,
} from '@/services/endpoints/diary';

const CONCURRENCY = 3;

type Session = {
  date: string;
  source: 'network' | 'cache';
  /** Oldest read of the session, for "Atualizado há" when it came from the stored copy (DIARY-36). */
  fetchedAt: number;
  exercises: { id: number; name: string; order: number }[];
  loads: Map<number, string | null>;
};

/** One concluded session of an exercise: its load as registered and the change from the one before (DIARY-31, DIARY-32). */
export type ProgressionEntry = { date: string; text: string; variation: string | null };
export type ProgressionExercise = { id: number; name: string; entries: ProgressionEntry[] };

export type Progression = {
  /** Sessions already tried, loaded or failed, for "Carregando sessão X de Y" (DIARY-34). */
  done: number;
  total: number;
  loading: boolean;
  exercises: ProgressionExercise[];
  /** Dates that failed to load (DIARY-33). */
  failed: string[];
  source: 'network' | 'cache';
  /** Oldest read among the sessions that came from the stored copy; 0 when none did. */
  fetchedAt: number;
  retryFailed: () => void;
};

/** Two reads per session: the workout of the date (for its `schedule_id`) and its executions. */
async function loadSession(date: string): Promise<Session> {
  const day = await readThrough(exercisesCacheKey(date), dayExercisesSchema, () => getDayExercises(date));
  const executions = await readThrough(executionsCacheKey(day.data.schedule_id), executionsSchema, () =>
    getExecutions(day.data.schedule_id),
  );
  return {
    date,
    source: day.source === 'cache' || executions.source === 'cache' ? 'cache' : 'network',
    fetchedAt: Math.min(day.fetchedAt, executions.fetchedAt),
    exercises: day.data.exercises.map((exercise) => ({ id: exercise.id, name: exercise.exercise_name, order: exercise.order })),
    loads: new Map(executions.data.map((execution) => [execution.exercise_id, execution.actual_weight ?? ''])),
  };
}

/** Per exercise, in the order of the most recent session, its sessions from oldest to newest. */
function buildExercises(sessions: Session[]): ProgressionExercise[] {
  const ordered = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  const names = new Map<number, string>();
  const rank = new Map<number, number>();
  for (const session of [...ordered].reverse()) {
    for (const exercise of session.exercises) {
      if (!names.has(exercise.id)) {
        names.set(exercise.id, exercise.name);
        rank.set(exercise.id, rank.size);
      }
    }
  }
  const result: ProgressionExercise[] = [];
  for (const [id, name] of names) {
    const entries: ProgressionEntry[] = [];
    let previous: number | null = null;
    for (const session of ordered) {
      if (!session.loads.has(id)) continue;
      const weight = session.loads.get(id);
      const top = topLoad(weight);
      entries.push({ date: session.date, text: describeLoad(weight), variation: entries.length > 0 ? formatVariation(previous, top) : null });
      previous = top;
    }
    if (entries.length > 0) result.push({ id, name, entries });
  }
  return result.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
}

type State = { key: string; sessions: Session[]; failed: string[]; done: number; loading: boolean };
const IDLE: State = { key: '', sessions: [], failed: [], done: 0, loading: false };

/**
 * Loads only the given concluded dates, at most 3 sessions at a time (DIARY-31). Local state instead of
 * `useQuery` because the screen needs per-session progress and a partial retry (design: Tech Decisions).
 */
export function useProgression(dates: readonly string[]): Progression {
  const [stored, setState] = useState<State>(IDLE);
  const runRef = useRef(0);
  const list = useMemo(() => [...new Set(dates)].sort(), [dates]);
  const key = list.join(',');
  // A state that belongs to other dates is not shown: the new dates are loading (or nothing to load).
  const state = useMemo<State>(
    () => (stored.key === key ? stored : { ...IDLE, key, loading: key !== '' }),
    [stored, key],
  );

  const run = useCallback(
    async (runKey: string, targets: string[], kept: Session[]) => {
      const id = ++runRef.current;
      const results = await runLimited(targets, CONCURRENCY, loadSession, (done) => {
        if (id === runRef.current) {
          setState({ key: runKey, sessions: kept, failed: [], done: kept.length + done, loading: true });
        }
      });
      if (id !== runRef.current) return;
      const sessions = [...kept];
      const failed: string[] = [];
      results.forEach((result, index) => {
        if (result.ok) sessions.push(result.value);
        else failed.push(targets[index]);
      });
      setState({ key: runKey, sessions, failed, done: sessions.length + failed.length, loading: false });
    },
    [],
  );

  useEffect(() => {
    if (key !== '') void run(key, key.split(','), []);
    return () => {
      runRef.current += 1;
    };
  }, [key, run]);

  const retryFailed = useCallback(() => {
    if (state.loading || state.failed.length === 0) return;
    setState({ key, sessions: state.sessions, failed: [], done: state.sessions.length, loading: true });
    void run(key, state.failed, state.sessions);
  }, [run, key, state]);

  const exercises = useMemo(() => buildExercises(state.sessions), [state.sessions]);
  const cached = state.sessions.filter((session) => session.source === 'cache');
  return {
    done: state.done,
    total: list.length,
    loading: state.loading,
    exercises,
    failed: state.failed,
    source: cached.length > 0 ? 'cache' : 'network',
    fetchedAt: cached.length > 0 ? Math.min(...cached.map((session) => session.fetchedAt)) : 0,
    retryFailed,
  };
}
