import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { AppApiError } from '@/services/api/errors';
import { parse } from '@/services/endpoints/parse';

const exerciseSchema = z.object({
  id: z.number().int(),
  exercise_name: z.string(),
  category: z.string().nullable(),
  details: z.string().nullable(),
  weight: z.string().nullable(),
  last_session_weight: z.string().nullable(),
  last_session_date: z.string().nullable(),
  /** The record of this date, null without one. Absent on a server that does not tell. */
  recorded: z
    .object({
      actual_weight: z.string(),
      sets_completed: z.number().int().nullable(),
      /** `skipped` when the workout was ended without it. */
      status: z.string().optional(),
      skip_reason: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  planned_sets: z.number().int().nullable(),
  planned_reps: z.string().nullable(),
  urls: z.array(z.string()).nullable(),
  order: z.number().int(),
});

/** What the student did in a free workout. */
export const freeRecordSchema = z.object({
  activities: z.array(z.string()),
  duration_minutes: z.number().int(),
  effort: z.number().int(),
  note: z.string().nullable(),
});

export type FreeRecord = z.infer<typeof freeRecordSchema>;

/** `GET /diary/exercises/{date}`; fields beyond these are ignored. */
export const dayExercisesSchema = z.object({
  schedule_id: z.number().int(),
  training_type: z.string(),
  date: z.string(),
  exercises: z.array(exerciseSchema),
  /** The server stores skipped exercises, so the workout can be ended with some pending. */
  can_skip: z.boolean().optional(),
  /** Only on a free workout. */
  free: z.object({ record: freeRecordSchema.nullable() }).optional(),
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
  status?: 'skipped';
  skip_reason?: SkipReason | null;
};

/** Why an exercise was skipped (SKIP-03). */
export type SkipReason = 'no_time' | 'equipment_busy' | 'pain' | 'other';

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
    ...(payload.status ? { status: payload.status, skip_reason: payload.skip_reason ?? null } : {}),
  });
}

/** Creates or corrects the record of a free workout. One per schedule, so a repeat is harmless. */
export async function putFreeWorkout(scheduleId: number, record: FreeRecord): Promise<void> {
  const { activities, duration_minutes, effort, note } = record;
  await apiClient.put(`/diary/free-workouts/${scheduleId}`, { activities, duration_minutes, effort, note });
}

const scheduledDatesSchema = z.array(z.object({ date: z.string(), has_executions: z.boolean(), completed: z.boolean().optional() }));

const planExerciseSchema = z.object({
  exercise_name: z.string(),
  category: z.string().nullable().optional(),
  planned_sets: z.number().int().nullable().optional(),
  planned_reps: z.string().nullable().optional(),
});

const cycleTrainingSchema = z.object({
  template_id: z.number().int(),
  name: z.string(),
  level: z.number().int(),
  frequency: z.string().nullable(),
  exercise_count: z.number().int(),
  scheduled_count: z.number().int(),
  /** Absent on a backend without UNSCH-02; the UI then hides the dates (UNSCH-14). */
  scheduled_dates: scheduledDatesSchema.optional(),
  /** The free workout of the cycle, which has no level and counts as one item. */
  free: z.boolean().optional(),
  /** What the training has, in order (SCHD-03). Absent on a backend without it, and on the free workout. */
  exercises: z.array(planExerciseSchema).optional(),
});

const cycleSchema = z.object({
  cycle_id: z.number().int(),
  cycle_name: z.string(),
  start_date: z.string(),
  end_date: z.string(),
  trainings: z.array(cycleTrainingSchema),
});

const freeTrainingSchema = z.object({
  template_id: z.number().int(),
  name: z.string(),
  scheduled_count: z.number().int(),
  scheduled_dates: scheduledDatesSchema,
});

/**
 * The free workout joins the trainings of its cycle, so occupied dates, conclusions and removal need no path of
 * their own. A server without it, or an older stored copy, simply has none (FREE-04).
 */
const cycleWithFreeSchema = cycleSchema
  .extend({ free_training: freeTrainingSchema.nullable().optional() })
  .transform(({ free_training: free, ...cycle }) =>
    free
      ? { ...cycle, trainings: [...cycle.trainings, { ...free, level: 0, frequency: null, exercise_count: 1, free: true }] }
      : cycle,
  );

/** `GET /diary/calendar/cycle-trainings`: active cycles with their trainings; an empty list is valid (TRAIN-52, TRAIN-54). */
export const cycleTrainingsSchema = z.array(cycleWithFreeSchema);

export type CycleTrainings = z.infer<typeof cycleTrainingsSchema>;
export type Cycle = CycleTrainings[number];
export type CycleTraining = Cycle['trainings'][number];

export async function getCycleTrainings(): Promise<CycleTrainings> {
  const { data } = await apiClient.get('/diary/calendar/cycle-trainings');
  return parse(cycleTrainingsSchema, data);
}

export type ScheduleRequest = {
  /** YYYY-MM-DD */
  training_date: string;
  template_id: number;
  cycle_id: number;
};

/** `POST /diary/calendar/schedule`: only the fields the app uses are validated (TRAIN-58, TRAIN-62). */
export const scheduleResponseSchema = z.object({
  schedule_id: z.number().int(),
  training_date: z.string(),
});

export type ScheduleResponse = z.infer<typeof scheduleResponseSchema>;

/** Schedules a training; needs connectivity, 409 and 400 arrive as `AppApiError('http')` (TRAIN-60, TRAIN-61). */
export async function scheduleTraining(request: ScheduleRequest): Promise<ScheduleResponse> {
  const { data } = await apiClient.post('/diary/calendar/schedule', {
    training_date: request.training_date,
    template_id: request.template_id,
    cycle_id: request.cycle_id,
  });
  return parse(scheduleResponseSchema, data);
}

/** Removes the schedule of `date` (YYYY-MM-DD); needs connectivity, 409 and 404 arrive as `AppApiError('http')` (UNSCH-07). */
export async function unscheduleTraining(date: string): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AppApiError('invalid_response');
  await apiClient.delete(`/diary/calendar/schedule/${date}`);
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const calendarDaySchema = z.object({
  date: isoDate,
  scheduled_training: z.string().nullable().optional(),
  /** The conclusion the server recorded for the date; absent on an older backend (DONE-06). */
  completed: z.boolean().optional(),
  has_heart_rate_data: z.boolean().optional(),
  avg_hr: z.number().nullable().optional(),
  max_hr: z.number().nullable().optional(),
  intensity_zone: z.string().nullable().optional(),
  calories: z.number().nullable().optional(),
});

/**
 * `GET /diary/calendar/month`. Only the fields the app uses are kept: `zone_color` and `has_workout_log`
 * are dropped, as are `summary.total_workouts_logged` and `completion_rate` (DIARY-08, DIARY-10).
 */
export const calendarMonthSchema = z.object({
  days: z.array(calendarDaySchema),
  summary: z
    .object({
      total_days_scheduled: z.number().optional(),
      total_activities: z.number().optional(),
    })
    .optional(),
});

export type CalendarMonth = z.infer<typeof calendarMonthSchema>;
export type CalendarDay = CalendarMonth['days'][number];

/** The month (`month` 1-12) of the diary calendar. Identity comes from the Bearer token (DIARY-01). */
export async function getCalendarMonth(year: number, month: number): Promise<CalendarMonth> {
  const { data } = await apiClient.get('/diary/calendar/month', { params: { year, month } });
  return parse(calendarMonthSchema, data);
}

/** One recorded execution; `actual_weight` is the only proof of a registered load (DIARY-15). */
export const executionSchema = z.object({
  exercise_id: z.number().int(),
  actual_weight: z.string().nullable().optional(),
  sets_completed: z.number().int().nullable().optional(),
  status: z.string().optional(),
  skip_reason: z.string().nullable().optional(),
});

export const executionsSchema = z.array(executionSchema);

export type Execution = z.infer<typeof executionSchema>;

/** Executions of one schedule; an empty list is valid. */
export async function getExecutions(scheduleId: number): Promise<Execution[]> {
  const { data } = await apiClient.get('/diary/exercise-executions', { params: { schedule_id: scheduleId } });
  return parse(executionsSchema, data);
}

const executionIdsSchema = z.array(z.object({ id: z.number().int(), exercise_id: z.number().int() }));

/**
 * Removes what the server holds for one exercise of one schedule (TOG-04). Nothing there, or gone meanwhile (404),
 * counts as removed. A concluded training answers 409.
 */
export async function deleteExecution(scheduleId: number, exerciseId: number): Promise<void> {
  const { data } = await apiClient.get('/diary/exercise-executions', { params: { schedule_id: scheduleId } });
  for (const execution of parse(executionIdsSchema, data).filter((row) => row.exercise_id === exerciseId)) {
    try {
      await apiClient.delete(`/diary/exercise-executions/${execution.id}`);
    } catch (error) {
      if (!(error instanceof AppApiError && error.status === 404)) throw error;
    }
  }
}
