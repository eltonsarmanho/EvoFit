import { useAnnounce } from '@/components/ui/status-message';
import { useIsOnline } from '@/features/training/connectivity';

/**
 * Says once, on iOS, that the connection is gone. Mounted in the tabs layout: the banners stay mounted in every
 * visited tab, so each of them speaking would end with the text of a screen out of view.
 */
export function useOfflineAnnouncement(): void {
  const online = useIsOnline();
  useAnnounce(online ? null : 'Sem conexão.');
}
