import { useQuery } from '@tanstack/react-query';

import { readThrough, shouldRetry } from '@/features/training/queries';
import { getProfile, profileSchema } from '@/services/endpoints/profile';

export const profileKeys = { data: ['profile'] as const };
/** Row of `response_cache`, erased with the other local data of the student (AD-004). */
export const PROFILE_CACHE_KEY = 'profile';

export function useProfile() {
  return useQuery({
    queryKey: profileKeys.data,
    queryFn: ({ signal }) => readThrough(PROFILE_CACHE_KEY, profileSchema, getProfile, signal),
    networkMode: 'always',
    retry: shouldRetry,
  });
}
