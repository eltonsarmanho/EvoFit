import { StyleSheet, Text, TextInput, View } from 'react-native';

import { StepButton } from '@/components/ui/step-button';
import { SetNumbers } from '@/features/training/components/set-numbers';
import type { SetTableProps } from '@/features/training/components/set-table';
import { INVALID_LOAD_MESSAGE, MAX_LOAD, loadText, stepLoad, validateLoad } from '@/features/training/domain/loads';
import { largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

/** A pyramid of three or four repetitions shows its loads in two columns, the odd last one centered (UXS-40). */
export const GRID_PYRAMID = [3, 4];

/** A pyramid: one load per repetition (two columns for three or four), then the numbered buttons centered (SETLAY-10 to SETLAY-17, UXS-40). */
export function PyramidSets({ loads, checked, previous, previousDate, onLoadChange, onToggle, disabled = false }: SetTableProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const firstOpen = checked.findIndex((flag) => !flag);
  const invalid = loads.flatMap((load, index) => (validateLoad(load).ok ? [] : [index]));
  // Large text needs the whole width for a field.
  const roomy = useFontScale() < largeText;
  const grid = GRID_PYRAMID.includes(loads.length) && roomy;

  return (
    <View style={{ gap: spacing.md }}>
      {previousDate && previous.some(Boolean) ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{`Anterior: cargas de ${previousDate}`}</Text>
      ) : null}
      <View testID="pyramid-fields" style={grid ? [styles.grid, { gap: spacing.md }] : { gap: spacing.md }}>
        {loads.map((load, index) => {
          const bad = invalid.includes(index);
          const before = loadText(previous[index] ?? '');
          const placeholder = disabled ? '—' : 'kg';
          const valid = validateLoad(load);
          const amount = valid.ok && valid.value !== '' ? Number(valid.value) : 0;
          const step = (direction: 1 | -1) => {
            const next = stepLoad(load, direction, [previous[index] ?? '']);
            if (next !== null) onLoadChange(index, next);
          };
          const open = !disabled && index === firstOpen;
          return (
            <View key={index} testID={`pyramid-field-${index}`} style={[{ gap: spacing.xs }, grid && styles.cell]}>
              <View style={[styles.label, { columnGap: spacing.sm }]}>
                <Text style={[typography.body, { color: colors.text }]}>{`Repetição ${index + 1}`}</Text>
                <Text accessibilityLabel={`Anterior: ${before ?? 'sem registro'}`} style={[typography.caption, { color: colors.textMuted }]}>
                  {`Anterior: ${before ?? '—'}`}
                </Text>
              </View>
              <View style={[styles.stepper, { gap: spacing.xs }]}>
                <StepButton
                  label={`Diminuir repetição ${index + 1} em 2,5 kg`}
                  sign="−"
                  size={minTouch}
                  disabled={disabled || !valid.ok || amount <= 0}
                  onPress={() => step(-1)}
                />
                <TextInput
                  accessibilityLabel={`Repetição ${index + 1}, carga em kg`}
                  accessibilityHint={disabled ? undefined : 'Deixe vazio para peso corporal.'}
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
                      paddingHorizontal: spacing.xs,
                    },
                  ]}
                />
                <StepButton
                  label={`Aumentar repetição ${index + 1} em 2,5 kg`}
                  sign="+"
                  size={minTouch}
                  disabled={disabled || !valid.ok || amount >= MAX_LOAD}
                  onPress={() => step(1)}
                />
              </View>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  // Two to a row: the basis leaves room for the gap, and the cap keeps a lone last field the width of the others.
  cell: { flexGrow: 1, flexBasis: '45%', maxWidth: '48%' },
  label: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  // Room for three digits and a decimal: the field stays small so the − and + fit two to a line.
  input: { flex: 1, maxWidth: 88, minHeight: minTouch, textAlign: 'center' },
});
