import { StyleSheet, Text, View } from 'react-native';

import { SetNumber } from '@/features/training/components/set-number';
import { useTheme } from '@/theme/use-theme';

type SetNumbersProps = {
  checked: boolean[];
  onToggle: (index: number) => void;
  testID: string;
  disabled?: boolean;
};

/** The numbered buttons that conclude the sets, centered and wrapping, with their hint (SETLAY-11, SINGLE-02). */
export function SetNumbers({ checked, onToggle, testID, disabled = false }: SetNumbersProps) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={[styles.center, { gap: spacing.sm }]}>
      {disabled ? null : (
        <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>Toque no número ao terminar a série</Text>
      )}
      <View testID={testID} style={[styles.numbers, { gap: spacing.md }]}>
        {checked.map((done, index) => (
          <SetNumber key={index} index={index} checked={done} disabled={disabled} onToggle={() => onToggle(index)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
