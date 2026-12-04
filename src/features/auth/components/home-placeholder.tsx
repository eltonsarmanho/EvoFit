import { Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { greeting } from '@/features/auth/greeting';
import { sessionManager, useSession } from '@/features/auth/session';
import { useTheme } from '@/theme/use-theme';

/** Provisional home: greeting and a confirmed logout, until the real tabs arrive (AUTH-33..35, AUTH-39). */
export function HomePlaceholder() {
  const { colors, spacing, typography } = useTheme();
  const name = useSession((state) => state.session?.user.name ?? null);

  const confirmLogout = () => {
    Alert.alert(
      'Sair da conta?',
      undefined,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sair', style: 'destructive', onPress: () => sessionManager.end('user') },
      ],
      { cancelable: true },
    );
  };

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <View style={[styles.content, { padding: spacing.xl, gap: spacing.xl }]}>
        <Text numberOfLines={1} ellipsizeMode="tail" style={[typography.title, { color: colors.text }]}>
          {greeting(name)}
        </Text>
        <Button label="Sair" onPress={confirmLogout} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, justifyContent: 'center' },
});
