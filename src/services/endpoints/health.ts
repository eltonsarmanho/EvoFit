import { z } from 'zod';

import { apiClient } from '@/services/api/client';

const healthSchema = z.object({ status: z.string(), service: z.string().optional() });
export type Health = z.infer<typeof healthSchema>;

export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const { data } = await apiClient.get('/health', { signal });
  return healthSchema.parse(data);
}
