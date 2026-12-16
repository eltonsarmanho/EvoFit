import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { parse } from '@/services/endpoints/parse';

/** Only what the share art needs of a watch activity. The server sends 0 for what the watch did not measure. */
const activitySchema = z.object({
  date: z.string(),
  sport: z.string(),
  /** Seconds. */
  duration: z.number(),
  calories: z.number(),
  hr_avg: z.number(),
  hr_max: z.number(),
});

export type Activity = z.infer<typeof activitySchema>;

export const activitiesSchema = z.object({ physiological_activities: z.array(activitySchema) });

export type Activities = z.infer<typeof activitiesSchema>;

/** `GET /health-data/raw-data`: the watch activities of the last `days` days. */
export async function getActivities(days: number): Promise<Activities> {
  const { data } = await apiClient.get('/health-data/raw-data', { params: { days } });
  return parse(activitiesSchema, data);
}
