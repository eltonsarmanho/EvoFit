import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Sheet } from '@/components/ui/sheet';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Choice = { key: string; name: string; cycleName: string | null };

type TrainingFieldProps = { choices: Choice[]; current: string; onChoose: (key: string) => void };

/** The chosen training in one field; a tap opens the list in a panel (CRG-01..05). */
export function TrainingField({ choices, current, onChoose }: TrainingFieldProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const [open, setOpen] = useState(false);
  const chosen = choices.find((choice) => choice.key === current) ?? choices[0];
  const single = choices.length === 1;
  const spoken = (choice: Choice) => (choice.cycleName ? `${choice.name}, ${choice.cycleName}` : choice.name);
  const names = (choice: Choice, color: string) => (
    <>
      <Text style={[typography.body, styles.strong, { color }]}>{choice.name}</Text>
      {choice.cycleName ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{choice.cycleName}</Text>
      ) : null}
    </>
  );
  const box = [
    styles.field,
    {
      backgroundColor: colors.surface,
      borderColor: colors.borderStrong,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      gap: spacing.md,
    },
  ];

  const label = (
    <View style={styles.fill}>
      <Text style={[typography.caption, { color: colors.textMuted }]}>Treino</Text>
      {names(chosen, colors.text)}
    </View>
  );

  // With one training there is nothing to choose: plain text, not a button that looks unavailable.
  if (single) {
    return (
      <View testID="training-field" accessible accessibilityLabel={`Treino: ${spoken(chosen)}`} style={box}>
        {label}
      </View>
    );
  }

  return (
    <>
      <Pressable
        testID="training-field"
        accessibilityRole="button"
        accessibilityLabel={`Treino: ${spoken(chosen)}. Trocar`}
        onPress={() => setOpen(true)}
        style={box}>
        {label}
        <View testID="training-field-arrow">
          <ChevronDown size={20} color={colors.link} />
        </View>
      </Pressable>
      {open ? (
        <Sheet title="Escolha o treino" onClose={() => setOpen(false)}>
          <View accessibilityRole="radiogroup" accessibilityLabel="Treino" style={{ gap: spacing.sm }}>
            {choices.map((choice) => {
              const checked = choice.key === chosen.key;
              return (
                <Pressable
                  key={choice.key}
                  accessibilityRole="radio"
                  accessibilityLabel={spoken(choice)}
                  accessibilityState={{ checked }}
                  onPress={() => {
                    setOpen(false);
                    onChoose(choice.key);
                  }}
                  style={[
                    styles.field,
                    styles.choice,
                    {
                      borderColor: checked ? colors.link : colors.borderStrong,
                      borderWidth: checked ? 2 : 1,
                      borderRadius: radius.md,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm,
                    },
                  ]}>
                  {names(choice, checked ? colors.link : colors.text)}
                </Pressable>
              );
            })}
          </View>
        </Sheet>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  strong: { fontFamily: fonts.textSemibold },
  fill: { flex: 1 },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch, borderWidth: 1 },
  choice: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center' },
});
