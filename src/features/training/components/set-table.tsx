import { StyleSheet, Text, TextInput, View } from 'react-native';

import { SetCheck } from '@/features/training/components/set-check';
import { PyramidSets } from '@/features/training/components/pyramid-sets';
import { INVALID_LOAD_MESSAGE, isPyramid, loadText, validateLoad, type PlannedVolume } from '@/features/training/domain/loads';
import { largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

export type SetTableProps = {
  exercise: PlannedVolume;
  /** What the entries show: one text per set; an empty text takes the load above it (SETROW-05). */
  loads: string[];
  checked: boolean[];
  /** The load of the last session, one per set, empty where it cannot be told (SETROW-08). */
  previous: string[];
  onLoadChange: (index: number, text: string) => void;
  onToggle: (index: number) => void;
};

/** The sets of an exercise: a pyramid has its own layout (SETLAY-10), the others a table (SETLAY-01). */
export function SetTable(props: SetTableProps) {
  return isPyramid(props.exercise.planned_reps) ? <PyramidSets {...props} /> : <SetRows {...props} />;
}

/** One row per set: Série, Anterior, KG and the tick (SETROW-01 to SETROW-14, SETLAY-01, SETLAY-02). */
function SetRows({ exercise, loads, checked, previous, onLoadChange, onToggle }: SetTableProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const large = useFontScale() >= largeText;
  const firstOpen = checked.findIndex((flag) => !flag);
  const invalid = loads.flatMap((load, index) => (validateLoad(load).ok ? [] : [index]));
  const muted = [typography.body, { color: colors.textMuted }];

  const header = (label: string, style: object) => (
    <Text style={[typography.caption, { color: colors.textMuted }, style]}>{label}</Text>
  );

  return (
    <View style={{ gap: spacing.sm }}>
      {large ? null : (
        // The cells name themselves for the screen reader, so the header is only for the eye.
        <View style={[styles.row, { gap: spacing.sm, paddingHorizontal: spacing.sm + 1 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {header('Série', styles.number)}
          {header('Anterior', styles.previous)}
          {header('KG', styles.load)}
          <View style={styles.tick} />
        </View>
      )}
      {loads.map((load, index) => {
        const done = checked[index] ?? false;
        const bad = invalid.includes(index);
        const placeholder = index === 0 ? 'Corpo' : (loads.slice(0, index).reverse().find((value) => value.trim()) ?? 'Corpo');
        const before = loadText(previous[index] ?? '');
        const input = (
          <TextInput
            accessibilityLabel={`Carga da série ${index + 1} (kg)`}
            accessibilityHint={index === 0 ? 'Deixe vazio para peso corporal.' : 'Vazio vale a carga da série de cima.'}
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
                borderColor: bad ? colors.danger : colors.borderStrong,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm,
              },
            ]}
          />
        );
        const rowStyle = [
          styles.rowBox,
          {
            borderRadius: radius.md,
            borderColor: done ? colors.success : index === firstOpen ? colors.primary : colors.border,
            borderWidth: index === firstOpen ? 2 : 1,
            backgroundColor: done ? colors.surfaceMuted : colors.surface,
            padding: spacing.sm,
          },
        ];
        const check = <SetCheck index={index} checked={done} onToggle={() => onToggle(index)} />;

        if (large) {
          return (
            <View key={index} testID={`set-row-${index}`} style={[rowStyle, { gap: spacing.sm }]}>
              <View style={[styles.between]}>
                <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>{`Série ${index + 1}`}</Text>
                {check}
              </View>
              <Text style={muted}>{`Anterior: ${before ?? 'sem registro'}`}</Text>
              <Text style={muted}>KG</Text>
              {input}
            </View>
          );
        }
        return (
          <View key={index} testID={`set-row-${index}`} style={[rowStyle, styles.row, { gap: spacing.sm }]}>
            <Text style={[typography.body, styles.number, { color: colors.text }]}>{index + 1}</Text>
            <Text accessibilityLabel={`Anterior: ${before ?? 'sem registro'}`} style={[typography.caption, styles.previous, { color: colors.textMuted }]}>
              {before ?? '—'}
            </Text>
            <View style={styles.load}>{input}</View>
            <View style={styles.tick}>{check}</View>
          </View>
        );
      })}
      {invalid.map((index) => (
        <Text key={index} accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>
          {`Série ${index + 1}: ${INVALID_LOAD_MESSAGE}`}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBox: {},
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  number: { width: 40, textAlign: 'center' },
  previous: { flex: 1 },
  load: { flex: 1.2 },
  tick: { width: minTouch },
  input: { minHeight: minTouch, borderWidth: 1, textAlign: 'center' },
});
