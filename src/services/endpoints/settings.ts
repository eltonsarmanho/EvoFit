import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { parse } from '@/services/endpoints/parse';

/** The student's choices, one row per student on the server (`/users/settings`). */
export const settingsSchema = z.object({
  appearance: z.enum(['system', 'light', 'dark']),
  rest_timer_enabled: z.boolean(),
});
export type AppSettings = z.infer<typeof settingsSchema>;

export async function getSettings(): Promise<AppSettings> {
  const { data } = await apiClient.get('/users/settings');
  return parse(settingsSchema, data);
}

/** Only the fields the student changed travel, so a choice never overwrites another one stored on the server. */
export async function putSettings(patch: Partial<AppSettings>): Promise<void> {
  await apiClient.put('/users/settings', patch);
}
