import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { SYNC_TIMEOUT_MS } from '@/services/endpoints/garmin';
import { parse } from '@/services/endpoints/parse';

/** `last_successful_sync` is absent on a server that cannot tell, and then the app never syncs on its own. */
const stateSchema = z.object({ is_authorized: z.boolean(), last_successful_sync: z.string().nullish() });
const syncSchema = z.object({ success: z.boolean(), saved: z.number().int(), updated: z.number().int() });
/** Only the Polar login page is ever opened. */
const authorizeSchema = z.object({ authorization_url: z.string().startsWith('https://flow.polar.com/') });
export type PolarState = z.infer<typeof stateSchema>;
export type PolarSyncResult = z.infer<typeof syncSchema>;

export async function getPolarState(): Promise<PolarState> {
  const { data } = await apiClient.get('/devices/polar/credentials');
  return parse(stateSchema, data);
}

export async function syncPolarActivities(): Promise<PolarSyncResult> {
  const { data } = await apiClient.post('/devices/sync', { device_type: 'Polar' }, { timeout: SYNC_TIMEOUT_MS });
  return parse(syncSchema, data);
}

export async function startPolarConnection(returnUrl: string): Promise<string> {
  const { data } = await apiClient.post('/devices/polar/mobile/authorize', { return_url: returnUrl });
  return parse(authorizeSchema, data).authorization_url;
}

/** The server exchanges the code and talks to the Polar twice, so it may take long. */
export async function completePolarConnection(code: string, state: string): Promise<void> {
  await apiClient.post('/devices/polar/mobile/complete', { code, state }, { timeout: SYNC_TIMEOUT_MS });
}

export async function disconnectPolar(): Promise<void> {
  await apiClient.delete('/devices/polar/mobile', { timeout: SYNC_TIMEOUT_MS });
}
