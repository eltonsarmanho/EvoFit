import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SetNumbers } from '@/features/training/components/set-numbers';
import type { SetTableProps } from '@/features/training/components/set-table';
import { INVALID_LOAD_MESSAGE, MAX_LOAD, previousText, stepLoad, validateLoad } from '@/features/training/domain/loads';
import { useTheme } from '@/theme/use-theme';

const STEP_WIDTH = 52;

type StepButtonProps = { label: string; sign: string; disabled: boolean; onPress: () => void };

function StepButton({ label, sign, disabled, onPress }: StepButtonProps) {
  const { colors, radius, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.step, { borderColor: colors.borderStrong, borderRadius: radius.md, opacity: disabled ? 0.4 : 1 }]}>
      <Text style={[typography.heading, { color: colors.text }]}>{sign}</Text>
    </Pressable>
  );
}

/** A normal exercise: one load with "−" and "+" for every set, then the numbered buttons (SINGLE-01 to SINGLE-10). */
export function SingleLoad({ loads, checked, previous, previousDate, onLoadAllChange, onToggle, disabled = false }: SetTableProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const load = loads[0] ?? '';
  const valid = validateLoad(load);
  const amount = valid.ok && valid.value !== '' ? Number(valid.value) : 0;
  const last = previousText(previous);
  const before = last && previousDate ? `${last} em ${previousDate}` : last;
  const open = !disabled && load.trim() === '' && checked.some((flag) => !flag);
  const step = (direction: 1 | -1) => {
    const next = stepLoad(load, direction, previous);
    if (next !== null) onLoadAllChange(next);
  };

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <View style={styles.center}>
          <Text style={[typography.body, { color: colors.text }]}>Carga (kg)</Text>
          <Text accessibilityLabel={`Anterior: ${before ?? 'sem registro'}`} style={[typography.caption, { color: colors.textMuted }]}>
            {`Anterior: ${before ?? '—'}`}
          </Text>
        </View>
        <View style={[styles.stepper, { gap: spacing.sm }]}>
          <StepButton label="Diminuir carga em 2,5 kg" sign="−" disabled={disabled || !valid.ok || amount <= 0} onPress={() => step(-1)} />
          <TextInput
            accessibilityLabel="Carga (kg)"
            accessibilityHint={disabled ? undefined : 'Vale para todas as séries. Deixe vazio para peso corporal.'}
            accessibilityState={{ disabled }}
            editable={!disabled}
            value={load}
            onChangeText={onLoadAllChange}
            placeholder={disabled ? '—' : 'Corpo'}
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
            style={[
              typography.heading,
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: !valid.ok ? colors.danger : open ? colors.link : colors.borderStrong,
                borderWidth: valid.ok && open ? 2 : 1,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm,
              },
            ]}
          />
          <StepButton label="Aumentar carga em 2,5 kg" sign="+" disabled={disabled || !valid.ok || amount >= MAX_LOAD} onPress={() => step(1)} />
        </View>
        {disabled || load.trim() !== '' ? null : (
          <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>Vazio é peso corporal.</Text>
        )}
      </View>
      <SetNumbers testID="set-numbers" checked={checked} onToggle={onToggle} disabled={disabled} />
      {valid.ok ? null : (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>
          {`Carga: ${INVALID_LOAD_MESSAGE}`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  step: { width: STEP_WIDTH, minHeight: STEP_WIDTH, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: STEP_WIDTH, borderWidth: 1, textAlign: 'center' },
});
