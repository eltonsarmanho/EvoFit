import { useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { isNewer } from '@/features/app-update/domain';
import { useSession } from '@/features/auth/session';
import { getLocalDb } from '@/features/training/outbox';
import { getPublishedVersions } from '@/services/endpoints/app';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';
import { DISMISSED_UPDATE_KEY } from '@/services/local-store/user-data';

/**
 * The newer version in the store of this device, or null (UPD-01..07). A failed read shows nothing. The refused
 * version stays on the device, per student.
 */
export function useAppUpdate(): { version: string | null; dismiss: () => void } {
  const userId = useSession((state) => (state.status === 'authenticated' ? String(state.session.user.id) : null));
  const client = useQueryClient();
  const published = useQuery({
    queryKey: ['app-version'],
    queryFn: ({ signal }) => getPublishedVersions(signal),
    networkMode: 'always',
    retry: false,
  });
  const key = ['update-dismissed', userId];
  // Empty when nothing was refused; undefined until it was read, so a refused card never flashes.
  const dismissed = useQuery({
    queryKey: key,
    queryFn: async () => {
      const row = await getResponse(getLocalDb(), userId!, DISMISSED_UPDATE_KEY).catch(() => null);
      return typeof row?.body === 'string' ? row.body : '';
    },
    enabled: userId !== null,
    networkMode: 'always',
  });
  const { refetch } = published;

  useFocusEffect(
    useCallback(() => {
      void refetch({ cancelRefetch: false });
    }, [refetch]),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch({ cancelRefetch: false });
    });
    return () => subscription.remove();
  }, [refetch]);

  const installed = Constants.expoConfig?.version ?? '';
  const latest = (Platform.OS === 'ios' ? published.data?.ios : published.data?.android) ?? '';
  const shown =
    !published.isError &&
    dismissed.data !== undefined &&
    isNewer(latest, installed) &&
    (dismissed.data === '' || isNewer(latest, dismissed.data));

  const dismiss = () => {
    if (userId === null) return;
    client.setQueryData(key, latest);
    void putResponse(getLocalDb(), userId, DISMISSED_UPDATE_KEY, latest, Date.now()).catch(() => undefined);
  };
  return { version: shown ? latest : null, dismiss };
}
