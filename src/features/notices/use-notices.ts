import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import { shouldRetry } from '@/features/training/queries';
import { AppApiError } from '@/services/api/errors';
import { getNotices, markNoticeRead, type Notice, type Notices } from '@/services/endpoints/student';

export const noticesKey = ['notices'] as const;

/** A server without the student routes answers 404: the bell and the questionnaire stay hidden (HFN-23). */
export const isUnavailable = (error: unknown) => error instanceof AppApiError && error.status === 404;

/**
 * The notices of the student, read again when the screen gains focus and when the app comes back (HFN-24). Nothing
 * is stored on the device, and the cache is emptied when the session ends (HFN-25).
 */
export function useNotices() {
  const query = useQuery({
    queryKey: noticesKey,
    queryFn: ({ signal }) => getNotices(signal),
    networkMode: 'always',
    retry: shouldRetry,
  });
  const { refetch } = query;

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

  return query;
}

/** Marks as read on screen at once, and on the server: a failure only brings the "Não lido" back on the next read. */
export function useMarkRead() {
  const client = useQueryClient();
  return useCallback(
    (notice: Notice) => {
      if (notice.read) return;
      client.setQueryData<Notices>(noticesKey, (old) =>
        old && {
          unread: Math.max(0, old.unread - 1),
          notices: old.notices.map((n) => (n.id === notice.id ? { ...n, read: true } : n)),
        },
      );
      void markNoticeRead(notice.id).catch(() => undefined);
    },
    [client],
  );
}
