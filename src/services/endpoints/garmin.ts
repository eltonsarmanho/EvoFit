import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { parse } from '@/services/endpoints/parse';

/** The login talks to Garmin on the server and may take long (GARM-03). */
export const CONNECT_TIMEOUT_MS = 60_000;
/** The sync downloads the activities synchronously on the server. */
export const SYNC_TIMEOUT_MS = 120_000;

/** `GET /devices/garmin/credentials`; the token itself never comes. */
export const garminStateSchema = z.object({
  has_credentials: z.boolean(),
  is_token_valid: z.boolean().optional(),
  needs_reauthentication: z.boolean().optional(),
  /** Absent on a server without the repeatable sync; `null` when never synced. */
  last_successful_sync: z.string().nullable().optional(),
});
export type GarminState = z.infer<typeof garminStateSchema>;

const connectSchema = z.union([z.object({ requires_mfa: z.literal(true) }), z.object({ status: z.literal('success') })]);

const syncSchema = z.object({ success: z.boolean(), saved: z.number().int(), updated: z.number().int() });
export type GarminSyncResult = z.infer<typeof syncSchema>;

export type GarminLogin = { email: string; password: string; mfaCode?: string };

/** Identity comes from the Bearer token, so no call sends a user id. */
export async function getGarminState(): Promise<GarminState> {
  const { data } = await apiClient.get('/devices/garmin/credentials');
  return parse(garminStateSchema, data);
}

/** Connects the watch. The password only travels in this body: never stored, cached or logged (GARM-07). */
export async function connectGarmin({ email, password, mfaCode }: GarminLogin): Promise<'connected' | 'mfa'> {
  const body = { email, password, ...(mfaCode ? { mfa_code: mfaCode } : {}) };
  const { data } = await apiClient.post('/devices/garmin/auth', body, { timeout: CONNECT_TIMEOUT_MS });
  return 'requires_mfa' in parse(connectSchema, data) ? 'mfa' : 'connected';
}

export async function disconnectGarmin(): Promise<void> {
  await apiClient.delete('/devices/garmin/credentials');
}

export async function syncGarminActivities(): Promise<GarminSyncResult> {
  const { data } = await apiClient.post('/devices/sync', { device_type: 'Garmin' }, { timeout: SYNC_TIMEOUT_MS });
  return parse(syncSchema, data);
}
