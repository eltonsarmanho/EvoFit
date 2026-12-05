import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { parse } from '@/services/endpoints/parse';

const exerciseSchema = z.object({
  id: z.number().int(),
  exercise_name: z.string(),
  category: z.string().nullable(),
  details: z.string().nullable(),
  weight: z.string().nullable(),
  last_session_weight: z.string().nullable(),
  last_session_date: z.string().nullable(),
  planned_sets: z.number().int().nullable(),
  planned_reps: z.string().nullable(),
  urls: z.array(z.string()).nullable(),
  order: z.number().int(),
});

/** `GET /diary/exercises/{date}`; fields beyond these are ignored. */
export const dayExercisesSchema = z.object({
  schedule_id: z.number().int(),
  training_type: z.string(),
  date: z.string(),
  exercises: z.array(exerciseSchema),
});

export type DayExercises = z.infer<typeof dayExercisesSchema>;
export type DayExercise = DayExercises['exercises'][number];

/** The workout of `date` (YYYY-MM-DD). Identity comes from the Bearer token, never from the URL. */
export async function getDayExercises(date: string): Promise<DayExercises> {
  const { data } = await apiClient.get(`/diary/exercises/${date}`);
  return parse(dayExercisesSchema, data);
}

/** Body of `POST /diary/exercise-executions` (TRAIN-13). */
export type ExecutionRequest = {
  schedule_id: number;
  exercise_id: number;
  actual_weight: string;
  sets_completed: number;
  reps_completed: string | null;
  notes: string | null;
};

/**
 * Idempotent upsert keyed by `(schedule_id, exercise_id)`. Any 2xx confirms (TRAIN-26):
 * the response body is deliberately never read or validated.
 */
export async function postExecution(payload: ExecutionRequest): Promise<void> {
  await apiClient.post('/diary/exercise-executions', {
    schedule_id: payload.schedule_id,
    exercise_id: payload.exercise_id,
    actual_weight: payload.actual_weight,
    sets_completed: payload.sets_completed,
    reps_completed: payload.reps_completed,
    notes: payload.notes,
  });
}
