import NativeDatePicker from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatBrDate, localIsoDate } from '@/features/training/domain/dates';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Noon of the local day, so the time zone never moves the date. An unreadable value opens on today. */
function toDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day, 12) : new Date();
}

/**
 * A date chosen in the native picker, never typed: the compact control on iOS, a field that opens the calendar
 * dialog on Android. The value stays `YYYY-MM-DD` and future days cannot be chosen.
 */
export function DateField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string;
}) {
  const { colors, spacing, radius, typography } = useTheme();
  const [open, setOpen] = useState(false);
  const picker = {
    value: toDate(value),
    maximumDate: new Date(),
    accentColor: colors.primary,
    onValueChange: (_event: unknown, date: Date) => {
      setOpen(false);
      onChange(localIsoDate(date));
    },
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <View style={styles.compact}>
          <NativeDatePicker {...picker} display="compact" locale="pt_BR" />
        </View>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${formatBrDate(value)}`}
            accessibilityHint="Abre o calendário"
            onPress={() => setOpen(true)}
            style={[
              styles.field,
              { borderColor: error ? colors.danger : colors.borderStrong, borderRadius: radius.md, paddingHorizontal: spacing.md },
            ]}>
            <Text style={[typography.body, { color: colors.text }]}>{formatBrDate(value)}</Text>
          </Pressable>
          {open ? <NativeDatePicker {...picker} presentation="dialog" onDismiss={() => setOpen(false)} /> : null}
        </>
      )}
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { alignItems: 'flex-start', minHeight: minTouch, justifyContent: 'center' },
  field: { borderWidth: 1, minHeight: minTouch, justifyContent: 'center' },
});
