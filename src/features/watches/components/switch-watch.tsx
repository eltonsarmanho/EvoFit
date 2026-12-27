import { router, type Href } from 'expo-router';

import { TextAction } from '@/components/ui/text-action';
import { WATCH_COPY } from '@/features/watches/copy';

/** "Trocar de relógio", on the screen of the only connected watch (UXS-30, WATCH-04). */
export function SwitchWatch() {
  return <TextAction label={WATCH_COPY.switchLink} onPress={() => router.push('/relogios' as Href)} />;
}
