import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { PROFILE_COPY, profileRows } from '@/features/profile/domain';
import type { useProfile } from '@/features/profile/queries';
import { useTheme } from '@/theme/use-theme';

type PersonalDataProps = {
  read: ReturnType<typeof useProfile>;
  onEdit: () => void;
};

/** The student's data, each line read as one item by the screen reader (PROF-01, PROF-06). */
export function PersonalData({ read, onEdit }: PersonalDataProps) {
  const { colors, spacing, radius, typography } = useTheme();

  if (!read.data) {
    return read.isError ? (
      <View style={{ gap: spacing.md }}>
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
          {PROFILE_COPY.loadFailed}
        </Text>
        <Button label="Tentar de novo" onPress={() => void read.refetch()} />
      </View>
    ) : (
      <ActivityIndicator accessibilityLabel="Carregando perfil" color={colors.primary} />
    );
  }

  return (
    <View style={{ gap: spacing.md }}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
        ]}>
        {profileRows(read.data.data).map(({ label, value }) => (
          <View key={label} accessible accessibilityLabel={`${label}: ${value}`}>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
            <Text style={[typography.body, { color: colors.text }]}>{value}</Text>
          </View>
        ))}
      </View>
      <Button label="Editar dados" onPress={onEdit} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
});
