import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { isoDateSchema, parse } from '@/services/endpoints/parse';

const measureSchema = z.number().nullable().optional();

const measurementSchema = z.object({
  id: z.number().int(),
  measurement_date: isoDateSchema,
  weight: measureSchema,
  body_fat_percentage: measureSchema,
  muscle_mass: measureSchema,
  waist_circumference: measureSchema,
});

/** `GET /body-composition/history`; fields beyond these are ignored. An unknown trend reads as none. */
export const bodyHistorySchema = z.object({
  total: z.number().int(),
  measurements: z.array(measurementSchema),
  weight_trend: z.enum(['up', 'down', 'stable']).nullable().catch(null),
  latest_weight: measureSchema,
  weight_change: measureSchema,
});

export type BodyHistory = z.infer<typeof bodyHistorySchema>;
export type Measurement = BodyHistory['measurements'][number];

/** Identity comes from the Bearer token, so no call sends a user id. */
export async function getBodyHistory(limit = 50): Promise<BodyHistory> {
  const { data } = await apiClient.get('/body-composition/history', { params: { limit } });
  return parse(bodyHistorySchema, data);
}

/** Body of `POST /body-composition`: only the fields of the form (EVO-12). Never logged (EVO-17). */
export type MeasurementRequest = {
  /** YYYY-MM-DD */
  measurement_date: string;
  weight: number;
  body_fat_percentage?: number;
  waist_circumference?: number;
};

/** Registers a measurement; needs connectivity. Any 2xx confirms: the response body is never read. */
export async function createMeasurement(request: MeasurementRequest): Promise<void> {
  const body: MeasurementRequest = { measurement_date: request.measurement_date, weight: request.weight };
  if (request.body_fat_percentage !== undefined) body.body_fat_percentage = request.body_fat_percentage;
  if (request.waist_circumference !== undefined) body.waist_circumference = request.waist_circumference;
  await apiClient.post('/body-composition', body);
}
