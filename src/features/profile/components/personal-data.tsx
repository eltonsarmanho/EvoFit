import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { PROFILE_COPY, profileCard } from '@/features/profile/domain';
import type { useProfile } from '@/features/profile/queries';
import { fonts, largeText } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

type PersonalDataProps = {
  read: ReturnType<typeof useProfile>;
  onEdit: () => void;
};

/** Who the student is, in one card that opens the edit form (UXS-34, PROF-06). */
export function PersonalData({ read, onEdit }: PersonalDataProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const large = useFontScale() >= largeText;

  if (!read.data) {
    return read.isError ? (
      <View style={{ gap: spacing.md }}>
        <StatusMessage message={PROFILE_COPY.loadFailed} />
        <Button label="Tentar de novo" onPress={() => void read.refetch()} />
      </View>
    ) : (
      <ActivityIndicator accessibilityLabel="Carregando perfil" color={colors.primary} />
    );
  }

  const { initials, name, email, measures } = profileCard(read.data.data);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Editar dados. ${name}, ${email}, ${measures}`}
      onPress={onEdit}
      style={[
        styles.card,
        !large && styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
      ]}>
      <View style={[styles.avatar, { backgroundColor: colors.primary, borderRadius: radius.pill }]}>
        <Text style={[typography.heading, { color: colors.onPrimary }]}>{initials}</Text>
      </View>
      <View style={!large && styles.text}>
        <Text style={[typography.body, styles.strong, { color: colors.text }]}>{name}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{email}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{measures}</Text>
      </View>
      <Text style={[typography.body, styles.strong, { color: colors.link }]}>Editar</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  strong: { fontFamily: fonts.textSemibold },
});
