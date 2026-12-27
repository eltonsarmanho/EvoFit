import { router, type Href } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isUnavailable, useNotices } from '@/features/notices/use-notices';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export function bellLabel(unread: number | null): string {
  if (unread === null || unread === 0) return 'Avisos';
  return `Avisos, ${unread} não ${unread === 1 ? 'lido' : 'lidos'}`;
}

/** The bell of the Início with the number of unread notices (HFN-16). Without a number while they cannot be read. */
export function NoticeBell() {
  const { colors, radius, typography } = useTheme();
  const notices = useNotices();
  if (isUnavailable(notices.error) || (notices.data === undefined && !notices.isError)) return null;
  const unread = notices.isError ? null : (notices.data?.unread ?? null);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={bellLabel(unread)}
      onPress={() => router.push('/avisos' as Href)}
      style={styles.target}>
      <Bell size={24} color={colors.text} />
      {unread ? (
        <View style={[styles.badge, { backgroundColor: colors.danger, borderRadius: radius.pill }]}>
          <Text style={[typography.caption, styles.count, { color: colors.surface }]}>{unread > 99 ? '99+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 2, right: 0, minWidth: 20, paddingHorizontal: 4, alignItems: 'center' },
  count: { fontFamily: fonts.textSemibold },
});
