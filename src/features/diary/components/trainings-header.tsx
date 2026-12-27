import { router, type Href } from 'expo-router';
import { Text, View } from 'react-native';

import { SegmentedControl } from '@/components/ui/segmented-control';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useTheme } from '@/theme/use-theme';

const VIEWS = [
  { id: 'calendar', label: 'Calendário' },
  { id: 'mine', label: 'Meus treinos' },
] as const;
type TrainingsView = (typeof VIEWS)[number]['id'];

const ROUTES: Record<TrainingsView, Href> = { calendar: '/diario', mine: '/treinos' };

/** The top of the two views of the Treinos tab (UXS-25). */
export function TrainingsHeader({ view }: { view: TrainingsView }) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={{ gap: spacing.md }}>
      <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>
        Treinos
      </Text>
      <OfflineBanner />
      <SegmentedControl options={VIEWS} value={view} onChange={(next) => next !== view && router.replace(ROUTES[next])} />
    </View>
  );
}
