import { Minus, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { TextField } from '@/components/ui/text-field';
import { stepLoad, validateLoad } from '@/features/training/domain/loads';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const INVALID_LOAD_MESSAGE = 'Informe uma carga válida (0 a 999 kg).';

type LoadEntryProps = {
  /** Field label, e.g. "Carga" or "Carga da série 2". */
  label: string;
  /** The text as typed; an empty text is bodyweight. */
  value: string;
  onChange: (text: string) => void;
};

/** One load input with the + and - buttons (TRAIN-07) and its validation message (TRAIN-08). */
export function LoadEntry({ label, value, onChange }: LoadEntryProps) {
  const { colors, spacing, radius } = useTheme();
  const error = validateLoad(value).ok ? null : INVALID_LOAD_MESSAGE;

  const stepButton = (delta: 2.5 | -2.5) => {
    const Icon = delta > 0 ? Plus : Minus;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${delta > 0 ? 'aumentar' : 'diminuir'} 2,5 kg`}
        onPress={() => onChange(stepLoad(value, delta))}
        style={[styles.step, { borderColor: colors.border, backgroundColor: colors.surfaceMuted, borderRadius: radius.md }]}>
        <Icon size={22} color={colors.text} />
      </Pressable>
    );
  };

  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      {stepButton(-2.5)}
      <View style={styles.field}>
        <TextField
          label={label}
          value={value}
          onChangeText={onChange}
          placeholder="Peso corporal"
          keyboardType="decimal-pad"
          error={error}
        />
      </View>
      {stepButton(2.5)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  field: { flex: 1 },
  step: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
