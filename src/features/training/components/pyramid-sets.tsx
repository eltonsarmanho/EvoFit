import { StyleSheet, Text, TextInput, View } from 'react-native';

import { SetNumber } from '@/features/training/components/set-number';
import type { SetTableProps } from '@/features/training/components/set-table';
import { INVALID_LOAD_MESSAGE, loadText, validateLoad } from '@/features/training/domain/loads';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** A pyramid: one load per repetition, then the numbered buttons centered (SETLAY-10 to SETLAY-17). */
export function PyramidSets({ loads, checked, previous, onLoadChange, onToggle }: SetTableProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const firstOpen = checked.findIndex((flag) => !flag);
  const invalid = loads.flatMap((load, index) => (validateLoad(load).ok ? [] : [index]));

  return (
    <View style={{ gap: spacing.md }}>
      {loads.map((load, index) => {
        const bad = invalid.includes(index);
        const before = loadText(previous[index] ?? '');
        const placeholder = index === 0 ? 'Corpo' : (loads.slice(0, index).reverse().find((value) => value.trim()) ?? 'Corpo');
        const open = index === firstOpen;
        return (
          <View key={index} testID={`pyramid-field-${index}`} style={{ gap: spacing.xs }}>
            <View style={[styles.label, { columnGap: spacing.sm }]}>
              <Text style={[typography.body, { color: colors.text }]}>{`Carga da repetição ${index + 1} (kg)`}</Text>
              <Text accessibilityLabel={`Anterior: ${before ?? 'sem registro'}`} style={[typography.caption, { color: colors.textMuted }]}>
                {`Anterior: ${before ?? '—'}`}
              </Text>
            </View>
            <TextInput
              accessibilityLabel={`Carga da repetição ${index + 1} (kg)`}
              accessibilityHint={index === 0 ? 'Deixe vazio para peso corporal.' : 'Vazio vale a carga da repetição de cima.'}
              value={load}
              onChangeText={(text) => onLoadChange(index, text)}
              placeholder={placeholder}
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              style={[
                typography.body,
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: bad ? colors.danger : open ? colors.primary : colors.borderStrong,
                  borderWidth: open && !bad ? 2 : 1,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.md,
                },
              ]}
            />
          </View>
        );
      })}
      <View style={[styles.center, { gap: spacing.sm }]}>
        <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>Toque no número ao terminar a série</Text>
        <View testID="pyramid-numbers" style={[styles.numbers, { gap: spacing.md }]}>
          {loads.map((_, index) => (
            <SetNumber key={index} index={index} checked={checked[index] ?? false} onToggle={() => onToggle(index)} />
          ))}
        </View>
      </View>
      {invalid.map((index) => (
        <Text key={index} accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>
          {`Repetição ${index + 1}: ${INVALID_LOAD_MESSAGE}`}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between' },
  input: { minHeight: minTouch, textAlign: 'left' },
  center: { alignItems: 'center' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
