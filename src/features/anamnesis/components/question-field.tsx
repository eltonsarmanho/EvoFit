import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TextField } from '@/components/ui/text-field';
import { integerRange } from '@/features/anamnesis/domain';
import type { Answers, Question } from '@/services/endpoints/student';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = {
  question: Question;
  value: Answers[string] | undefined;
  onChange: (value: Answers[string]) => void;
  /** Told after an attempt to move on without the required answer (HFN-06). */
  error: boolean;
};

export const REQUIRED_MESSAGE = 'Responda esta pergunta.';

/** One question of the form, with every choice on screen as a target of at least 44 pt. */
export function QuestionField({ question, value, onChange, error }: Props) {
  const { colors, spacing, radius, typography } = useTheme();
  const multi = question.type === 'multi';
  const picked = [value ?? []].flat().map(String);

  const toggle = (option: string) => {
    if (!multi) return onChange(option);
    onChange(picked.includes(option) ? picked.filter((v) => v !== option) : [...picked, option]);
  };

  const option = (key: string, label: string, selected: boolean, press: () => void, compact = false) => (
    <Pressable
      key={key}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityLabel={compact ? `${question.label}: ${label}` : label}
      accessibilityState={{ checked: selected }}
      onPress={press}
      style={[
        styles.option,
        compact && styles.compact,
        {
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderRadius: radius.md,
          borderWidth: 2,
          borderColor: selected ? colors.link : colors.borderStrong,
          backgroundColor: selected ? colors.surfaceMuted : colors.surface,
        },
      ]}>
      {/* The tick carries the choice too, never the color alone. */}
      {selected ? <Check size={18} color={colors.link} /> : null}
      <Text style={[typography.body, compact ? undefined : styles.fill, selected && styles.selected, { color: colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ gap: spacing.sm }}>
      {question.type === 'text' ? (
        <TextField
          label={question.label}
          value={typeof value === 'string' ? value : ''}
          onChangeText={onChange}
          multiline
          maxLength={1000}
        />
      ) : (
        <>
          <Text style={[typography.body, styles.selected, { color: colors.text }]}>{question.label}</Text>
          {question.type === 'integer' ? (
            <View style={[styles.numbers, { gap: spacing.sm }]}>
              {integerRange(question).map((n) =>
                option(String(n), String(n), value === n, () => onChange(n), true),
              )}
            </View>
          ) : (
            question.options.map((o, i) => (
              <View key={o.value} style={{ gap: spacing.sm }}>
                {o.group && o.group !== question.options[i - 1]?.group ? (
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{o.group}</Text>
                ) : null}
                {option(o.value, o.label, picked.includes(o.value), () => toggle(o.value))}
              </View>
            ))
          )}
        </>
      )}
      {question.help_text ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{question.help_text}</Text>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>
          {REQUIRED_MESSAGE}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  compact: { minWidth: minTouch, justifyContent: 'center' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap' },
  fill: { flex: 1 },
  selected: { fontFamily: fonts.textSemibold },
});
