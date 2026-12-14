import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { isoDateSchema, parse } from '@/services/endpoints/parse';

const measureSchema = z.number().nullable().optional();

/** The values of a bioimpedance scale besides weight and body fat, as the API names them (BIOA-02). */
export const BIO_API_FIELDS = [
  'fat_mass',
  'visceral_fat',
  'resting_metabolism_kcal',
  'skeletal_muscle_percentage',
  'skeletal_muscle_mass',
  'bmi',
  'fat_free_mass',
  'bone_mass',
  'body_water_percentage',
] as const;
export type BioApiField = (typeof BIO_API_FIELDS)[number];

const measurementSchema = z.object({
  id: z.number().int(),
  measurement_date: isoDateSchema,
  weight: measureSchema,
  body_fat_percentage: measureSchema,
  muscle_mass: measureSchema,
  waist_circumference: measureSchema,
  fat_mass: measureSchema,
  visceral_fat: measureSchema,
  resting_metabolism_kcal: measureSchema,
  skeletal_muscle_percentage: measureSchema,
  skeletal_muscle_mass: measureSchema,
  bmi: measureSchema,
  fat_free_mass: measureSchema,
  bone_mass: measureSchema,
  body_water_percentage: measureSchema,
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

/** How many measurements a read asks for. The server's `total` counts only what it returns. */
export const BODY_HISTORY_LIMIT = 50;

/** Identity comes from the Bearer token, so no call sends a user id. */
export async function getBodyHistory(limit = BODY_HISTORY_LIMIT): Promise<BodyHistory> {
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
} & Partial<Record<BioApiField, number>>;

/** Registers a measurement; needs connectivity. Any 2xx confirms: the response body is never read. */
export async function createMeasurement(request: MeasurementRequest): Promise<void> {
  const body: MeasurementRequest = { measurement_date: request.measurement_date, weight: request.weight };
  if (request.body_fat_percentage !== undefined) body.body_fat_percentage = request.body_fat_percentage;
  if (request.waist_circumference !== undefined) body.waist_circumference = request.waist_circumference;
  for (const field of BIO_API_FIELDS) if (request[field] !== undefined) body[field] = request[field];
  await apiClient.post('/body-composition', body);
}

/**
 * Body of `PUT /body-composition/{id}`: only the fields that changed. The server applies just what is sent
 * and `null` clears a field; `bmi: null` makes it recompute the BMI (ECL-10, BIOA-05).
 */
export type MeasurementPatch = {
  measurement_date?: string;
  weight?: number;
  body_fat_percentage?: number | null;
  waist_circumference?: number | null;
} & Partial<Record<BioApiField, number | null>>;

const PATCH_FIELDS = ['measurement_date', 'weight', 'body_fat_percentage', 'waist_circumference', ...BIO_API_FIELDS] as const;

/** Edits a measurement; needs connectivity. Any 2xx confirms: the response body is never read. */
export async function updateMeasurement(id: number, patch: MeasurementPatch): Promise<void> {
  const body: Record<string, unknown> = {};
  for (const field of PATCH_FIELDS) if (patch[field] !== undefined) body[field] = patch[field];
  await apiClient.put(`/body-composition/${id}`, body);
}

/** Deletes a measurement (204); needs connectivity. The server only finds measurements of the token's student. */
export async function deleteMeasurement(id: number): Promise<void> {
  await apiClient.delete(`/body-composition/${id}`);
}
