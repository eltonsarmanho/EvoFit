import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { isoDateSchema, parse } from '@/services/endpoints/parse';

/** Status of the ACWR computed by the server; any other value reads as `unknown` (EVO-02). */
export const loadStatusSchema = z.enum(['optimal', 'low', 'moderate', 'high', 'unknown']).catch('unknown');

const loadPointSchema = z.object({
  date: isoDateSchema,
  trimp_diario: z.number(),
  carga_aguda: z.number(),
  carga_cronica: z.number(),
  acwr: z.number().nullable(),
  status: loadStatusSchema,
});

/** `GET /charts/calories-over-time`: the name is historical, the content is TRIMP; extra fields are ignored. */
export const loadSeriesSchema = z.object({ data: z.array(loadPointSchema) });

/** `GET /charts/intensity-distribution`. */
export const intensitySchema = z.object({
  distribution: z.array(z.object({ zona: z.string(), quantidade: z.number() })),
});

/** `GET /charts/training-load` grouped by week: one entry per week start with the TRIMP of each zone. */
export const weeklyLoadSchema = z.object({
  data: z.array(
    z.object({
      date: isoDateSchema,
      zones: z.array(z.object({ zona: z.string(), trimp: z.number() })),
    }),
  ),
});

export type LoadStatus = z.infer<typeof loadStatusSchema>;
export type LoadSeries = z.infer<typeof loadSeriesSchema>;
export type LoadPoint = LoadSeries['data'][number];
export type Intensity = z.infer<typeof intensitySchema>;
export type WeeklyLoad = z.infer<typeof weeklyLoadSchema>;

/** Identity comes from the Bearer token, so no call sends a user id. */
export async function getLoadSeries(days: number): Promise<LoadSeries> {
  const { data } = await apiClient.get('/charts/calories-over-time', { params: { days } });
  return parse(loadSeriesSchema, data);
}

export async function getIntensity(days: number): Promise<Intensity> {
  const { data } = await apiClient.get('/charts/intensity-distribution', { params: { days } });
  return parse(intensitySchema, data);
}

export async function getWeeklyLoad(days: number): Promise<WeeklyLoad> {
  const { data } = await apiClient.get('/charts/training-load', { params: { days, group_by: 'week' } });
  return parse(weeklyLoadSchema, data);
}
