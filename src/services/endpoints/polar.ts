import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { SYNC_TIMEOUT_MS } from '@/services/endpoints/garmin';
import { parse } from '@/services/endpoints/parse';

const stateSchema = z.object({ is_authorized: z.boolean() });
const syncSchema = z.object({ success: z.boolean(), saved: z.number().int(), updated: z.number().int() });
export type PolarSyncResult = z.infer<typeof syncSchema>;

/** The Polar is connected on the website; the app only reads the state and syncs. */
export async function getPolarState(): Promise<z.infer<typeof stateSchema>> {
  const { data } = await apiClient.get('/devices/polar/credentials');
  return parse(stateSchema, data);
}

export async function syncPolarActivities(): Promise<PolarSyncResult> {
  const { data } = await apiClient.post('/devices/sync', { device_type: 'Polar' }, { timeout: SYNC_TIMEOUT_MS });
  return parse(syncSchema, data);
}
