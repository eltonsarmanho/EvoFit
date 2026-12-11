import { StyleSheet, Text, View } from 'react-native';

import { zoneChip } from '@/features/diary/domain/zones';
import { useTheme } from '@/theme/use-theme';
import { fonts } from '@/theme/tokens';

/** Chip of the heart-rate zone: text `Z0`..`Z5` or `S/FC`, zone-token border, neutral background (DIARY-07..09). */
export function ZoneChip({ zone }: { zone: string | null | undefined }) {
  const { colors, spacing, radius, typography } = useTheme();
  const chip = zoneChip(zone);
  if (!chip) return null;

  return (
    <View
      accessible
      accessibilityLabel={zone === 'Sem FC' ? 'Sem FC' : `Zona ${chip.label.slice(1)}`}
      style={[
        styles.chip,
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors[chip.token],
          borderRadius: radius.pill,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs / 2,
        },
      ]}>
      <Text style={[typography.caption, styles.text, { color: colors.text }]}>{chip.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', borderWidth: 2 },
  text: { fontFamily: fonts.textSemibold },
});
