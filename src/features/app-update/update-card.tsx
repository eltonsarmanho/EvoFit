import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { STORE_URL } from '@/features/app-update/domain';
import { useAppUpdate } from '@/features/app-update/use-app-update';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** The invitation to get the newer version from the store; nothing when there is none (app-update-notice). */
export function UpdateCard() {
  const { colors, spacing, radius, typography } = useTheme();
  const { version, dismiss } = useAppUpdate();
  const [failed, setFailed] = useState(false);
  if (version === null) return null;

  const openStore = async () => {
    setFailed(false);
    try {
      await Linking.openURL(Platform.OS === 'ios' ? STORE_URL.ios : STORE_URL.android);
    } catch {
      setFailed(true);
    }
  };

  return (
    <View
      testID="update-card"
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.link, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
      ]}>
      <View>
        <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
          Nova versão disponível
        </Text>
        <Text style={[typography.body, { color: colors.textMuted }]}>{`Versão ${version} do EvoFit na loja.`}</Text>
      </View>
      <Button label="Atualizar" onPress={() => void openStore()} />
      <TextAction label="Agora não" role="button" onPress={dismiss} />
      <StatusMessage
        message={failed ? 'Não foi possível abrir a loja. Procure por EvoFit na loja do seu aparelho.' : undefined}
        tone="danger"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  strong: { fontFamily: fonts.textSemibold },
});
