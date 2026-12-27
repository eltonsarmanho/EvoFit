import { z } from 'zod';

import { apiClient } from '@/services/api/client';
import { parse } from '@/services/endpoints/parse';

/** The version of the app published in each store, null when the server was not told (app-update-notice). */
const versionsSchema = z.object({ ios: z.string().nullable(), android: z.string().nullable() });
export type PublishedVersions = z.infer<typeof versionsSchema>;

export async function getPublishedVersions(signal?: AbortSignal): Promise<PublishedVersions> {
  const { data } = await apiClient.get('/app/version', { signal });
  return parse(versionsSchema, data);
}
