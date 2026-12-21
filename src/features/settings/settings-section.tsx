import { Timer } from 'lucide-react-native';
import type { ReactNode } from 'react';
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
const REST_LABEL = 'Contar descanso';
const REST_HINT = 'Conta o descanso quando você marca uma série.';

/** The settings of the Perfil: the rest timer under what comes first in its card, and the appearance (CONF-01, CONF-05). */
export function SettingsSection({ children }: { children?: ReactNode }) {
  const { colors, spacing, radius, typography } = useTheme();
  const { values, saveError } = useSettings();
  const setRest = (enabled: boolean) => void changeSettings({ rest_timer_enabled: enabled });

  return (
    <View style={{ gap: spacing.lg }}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
        ]}>
        {children}
        {/* The whole row is the target, as in the system settings. */}
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={REST_LABEL}
          accessibilityHint={REST_HINT}
          accessibilityState={{ checked: values.rest_timer_enabled }}
          onPress={() => setRest(!values.rest_timer_enabled)}
          style={[
            styles.row,
            { gap: spacing.md, paddingVertical: spacing.sm, borderTopColor: colors.border, borderTopWidth: children ? 1 : 0 },
          ]}>
          <Timer size={20} color={colors.link} />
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
      </View>
      <View style={{ gap: spacing.sm }}>
        <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
          Aparência
        </Text>
        <SegmentedControl
          options={APPEARANCES}
          value={values.appearance}
          onChange={(appearance) => void changeSettings({ appearance })}
        />
      </View>
      <StatusMessage message={saveError} tone="danger" variant="caption" />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  card: { borderWidth: 1 },
  strong: { fontFamily: fonts.textSemibold },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
});
