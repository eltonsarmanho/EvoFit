import { router, type Href } from 'expo-router';
import { Text } from 'react-native';

import { WatchEntry } from '@/components/ui/watch-entry';
import { TextAction } from '@/components/ui/text-action';
import { GarminCard } from '@/features/garmin/components/garmin-card';
import { useGarminState } from '@/features/garmin/sync';
import { PolarCard } from '@/features/profile/components/polar-card';
import { usePolarState } from '@/features/profile/polar';
import { WatchInvite } from '@/features/watches/components/watch-invite';
import { WATCH_COPY } from '@/features/watches/copy';
import { watchesView } from '@/features/watches/domain';
import { useTheme } from '@/theme/use-theme';

const open = () => router.push('/relogios' as Href);

/**
 * The Início entry to the student's watch: the one that is connected, the invitation to connect one, or a neutral card
 * while the states are unknown. With one watch there is a way to change it, with two (connected on the web) a warning
 * (WATCH-01 to WATCH-05).
 */
export function WatchesCard() {
  const { colors, typography } = useTheme();
  const garmin = useGarminState();
  const polar = usePolarState();
  const view = watchesView(garmin.data, polar.data);

  if (view.kind === 'none') return <WatchInvite onPress={open} />;
  if (view.kind === 'unknown') return <WatchEntry title={WATCH_COPY.unknownTitle} line={WATCH_COPY.unknownLine} onPress={open} />;

  const both = view.garmin && view.polar;
  return (
    <>
      {view.garmin ? <GarminCard /> : null}
      {view.polar ? <PolarCard /> : null}
      {both ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {WATCH_COPY.twoConnected}
        </Text>
      ) : (
        <TextAction label={WATCH_COPY.switchLink} onPress={open} />
      )}
    </>
  );
}
