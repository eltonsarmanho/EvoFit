import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { env } from '@/config/env';
import { getHealth } from '@/services/endpoints/health';
import { useTheme } from '@/theme/use-theme';

// Temporary connectivity screen: confirms the phone reaches the backend. Replaced by auth in `mobile-auth`.
export default function ConnectionCheckScreen() {
  const { colors, spacing, radius, typography } = useTheme();
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
  });

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Image source={require('@/../assets/images/logo.png')} style={styles.logo} contentFit="contain" />
      <Text style={[typography.title, { color: colors.text }]}>EvoFit</Text>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg },
        ]}>
        <Text style={[typography.caption, { color: colors.textMuted }]}>Servidor</Text>
        <Text style={[typography.body, { color: colors.text }]} selectable>
          {env.apiUrl}
        </Text>
        {health.isPending ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.md }} />
        ) : health.isError ? (
          <Text style={[typography.body, { color: colors.danger, marginTop: spacing.md }]}>
            Sem conexão com a API ({health.error.message})
          </Text>
        ) : (
          <Text style={[typography.body, { color: colors.success, marginTop: spacing.md }]}>
            Conectado: {health.data.status}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => health.refetch()}
          style={[styles.button, { backgroundColor: colors.primary, borderRadius: radius.md, marginTop: spacing.lg }]}>
          <Text style={[typography.body, { color: colors.onPrimary, fontWeight: '600' }]}>Testar novamente</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  logo: { width: 96, height: 126 },
  card: { width: '100%', borderWidth: 1 },
  button: { paddingVertical: 12, alignItems: 'center' },
});
