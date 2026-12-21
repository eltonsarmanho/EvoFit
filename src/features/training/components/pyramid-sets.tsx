import { StyleSheet, Text, TextInput, View } from 'react-native';

import { SetNumbers } from '@/features/training/components/set-numbers';
import type { SetTableProps } from '@/features/training/components/set-table';
import { INVALID_LOAD_MESSAGE, loadText, validateLoad } from '@/features/training/domain/loads';
import { largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

/** A pyramid of this many repetitions shows its loads in two columns (UXS-40). */
export const GRID_PYRAMID = 4;

/** A pyramid: one load per repetition (a grid of 2 by 2 for four), then the numbered buttons centered (SETLAY-10 to SETLAY-17, UXS-40). */
export function PyramidSets({ loads, checked, previous, previousDate, onLoadChange, onToggle, disabled = false }: SetTableProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const firstOpen = checked.findIndex((flag) => !flag);
  const invalid = loads.flatMap((load, index) => (validateLoad(load).ok ? [] : [index]));
  // Large text needs the whole width for a field.
  const roomy = useFontScale() < largeText;
  const grid = loads.length === GRID_PYRAMID && roomy;

  return (
    <View style={{ gap: spacing.md }}>
      {previousDate && previous.some(Boolean) ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{`Anterior: cargas de ${previousDate}`}</Text>
      ) : null}
      <View testID="pyramid-fields" style={grid ? [styles.grid, { gap: spacing.md }] : { gap: spacing.md }}>
        {loads.map((load, index) => {
          const bad = invalid.includes(index);
          const before = loadText(previous[index] ?? '');
          const above = index === 0 ? 'Corpo' : (loads.slice(0, index).reverse().find((value) => value.trim()) ?? 'Corpo');
          const placeholder = disabled ? '—' : above;
          const open = !disabled && index === firstOpen;
          return (
            <View key={index} testID={`pyramid-field-${index}`} style={[{ gap: spacing.xs }, grid && styles.cell]}>
              <View style={[styles.label, { columnGap: spacing.sm }]}>
                <Text style={[typography.body, { color: colors.text }]}>{`Carga da repetição ${index + 1} (kg)`}</Text>
                <Text accessibilityLabel={`Anterior: ${before ?? 'sem registro'}`} style={[typography.caption, { color: colors.textMuted }]}>
                  {`Anterior: ${before ?? '—'}`}
                </Text>
              </View>
              <TextInput
                accessibilityLabel={`Carga da repetição ${index + 1} (kg)`}
                accessibilityHint={
                  disabled ? undefined : index === 0 ? 'Deixe vazio para peso corporal.' : 'Vazio vale a carga da repetição de cima.'
                }
                accessibilityState={{ disabled }}
                editable={!disabled}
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
                    borderColor: bad ? colors.danger : open ? colors.link : colors.borderStrong,
                    borderWidth: open && !bad ? 2 : 1,
                    borderRadius: radius.md,
                    paddingHorizontal: spacing.md,
                  },
                ]}
              />
            </View>
          );
        })}
      </View>
      <SetNumbers testID="pyramid-numbers" checked={checked} onToggle={onToggle} disabled={disabled} />
      {invalid.map((index) => (
        <Text key={index} accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>
          {`Repetição ${index + 1}: ${INVALID_LOAD_MESSAGE}`}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // Two to a row: the basis leaves room for the gap.
  cell: { flexGrow: 1, flexBasis: '45%' },
  label: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between' },
  input: { minHeight: minTouch, textAlign: 'left' },
});
