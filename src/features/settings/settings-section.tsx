import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { SegmentedControl } from '@/components/ui/segmented-control';
import { StatusMessage } from '@/components/ui/status-message';
import { changeSettings, useSettings } from '@/features/settings/store';
import type { AppSettings } from '@/services/endpoints/settings';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const APPEARANCES: readonly { id: AppSettings['appearance']; label: string }[] = [
  { id: 'system', label: 'Automático' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
];
const REST_LABEL = 'Tempo entre séries';
const REST_HINT = 'Conta o descanso quando você marca uma série.';

/** "Configurações" of the Perfil: the appearance and the rest timer (CONF-01, CONF-05). */
export function SettingsSection() {
  const { colors, spacing, typography } = useTheme();
  const { values, saveError } = useSettings();
  const setRest = (enabled: boolean) => void changeSettings({ rest_timer_enabled: enabled });

  return (
    <View style={{ gap: spacing.sm }}>
      <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
        Configurações
      </Text>
      <Text style={[typography.body, { color: colors.text }]}>Aparência</Text>
      <SegmentedControl
        options={APPEARANCES}
        value={values.appearance}
        onChange={(appearance) => void changeSettings({ appearance })}
      />
      {/* The whole row is the target, as in the system settings. */}
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={REST_LABEL}
        accessibilityHint={REST_HINT}
        accessibilityState={{ checked: values.rest_timer_enabled }}
        onPress={() => setRest(!values.rest_timer_enabled)}
        style={[styles.row, { gap: spacing.md }]}>
        <View style={styles.fill}>
          <Text style={[typography.body, { color: colors.text }]}>{REST_LABEL}</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{REST_HINT}</Text>
        </View>
        <Switch
          testID="rest-timer-switch"
          value={values.rest_timer_enabled}
          onValueChange={setRest}
          trackColor={{ true: colors.primary }}
        />
      </Pressable>
      <StatusMessage message={saveError} tone="danger" variant="caption" />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  strong: { fontFamily: fonts.textSemibold },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
});
