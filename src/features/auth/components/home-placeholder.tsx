import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { greeting } from '@/features/auth/greeting';
import { useSession } from '@/features/auth/session';
import { useSignOut } from '@/features/training/use-sign-out';
import { useTheme } from '@/theme/use-theme';

/** Provisional home: greeting and a confirmed logout, until the real tabs arrive (AUTH-33..35, AUTH-39). */
export function HomePlaceholder() {
  const { colors, spacing, typography } = useTheme();
  const name = useSession((state) => state.session?.user.name ?? null);

  const { requestSignOut } = useSignOut();

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <View style={[styles.content, { padding: spacing.xl, gap: spacing.xl }]}>
        <Text numberOfLines={1} ellipsizeMode="tail" style={[typography.title, { color: colors.text }]}>
          {greeting(name)}
        </Text>
        <Button label="Sair" onPress={() => void requestSignOut()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, justifyContent: 'center' },
});
