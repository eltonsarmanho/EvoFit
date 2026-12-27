import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { shouldRetry } from '@/features/training/queries';
import { getAnamnesis } from '@/services/endpoints/student';

export const anamnesisKey = ['anamnesis'] as const;

/**
 * The request of the trainer and the last answers. Health data: memory only, never stored on the device, and dropped
 * as soon as no screen uses it.
 */
export function useAnamnesis() {
  const query = useQuery({
    queryKey: anamnesisKey,
    queryFn: ({ signal }) => getAnamnesis(signal),
    networkMode: 'always',
    retry: shouldRetry,
    gcTime: 0,
  });
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      void refetch({ cancelRefetch: false });
    }, [refetch]),
  );
  return query;
}
