import { router, type Href } from 'expo-router';
import { ClipboardList } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { useAnamnesis } from '@/features/anamnesis/use-anamnesis';
import { isUnavailable } from '@/features/notices/use-notices';
import { ListRow } from '@/features/profile/components/list-row';
import { useTheme } from '@/theme/use-theme';

/** "Questionário" > "Formulário Saúde" of the Perfil (HFN-01, HFN-02), hidden on a server without it (HFN-23). */
export function QuestionnaireSection() {
  const { colors, spacing, radius, typography } = useTheme();
  const anamnesis = useAnamnesis();
  if (isUnavailable(anamnesis.error) || (anamnesis.data === undefined && !anamnesis.isError)) return null;

  return (
    <View style={{ gap: spacing.sm }}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        Questionário
      </Text>
      <View
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.lg,
          paddingHorizontal: spacing.lg,
        }}>
        <ListRow
          first
          icon={ClipboardList}
          label="Formulário Saúde"
          value={anamnesis.data?.pending ? 'Pedido do professor' : undefined}
          onPress={() => router.push('/questionario' as Href)}
        />
      </View>
    </View>
  );
}
