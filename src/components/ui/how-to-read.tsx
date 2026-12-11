import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type HowToReadProps = {
  /** The explanation; line breaks are kept. */
  text: string;
  /** What the help is about, added to the label read by the screen reader (`Como ler: <subject>`). */
  subject?: string;
};

/** "Como ler": a button that opens and closes a short explanation in place; starts closed (ECL-03). */
export function HowToRead({ text, subject }: HowToReadProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <View style={{ gap: spacing.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={subject ? `Como ler: ${subject}` : 'Como ler'}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((open) => !open)}
        style={{ minHeight: minTouch, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs }}
      >
        <Text style={[typography.body, { color: colors.link, fontFamily: fonts.textSemibold }]}>Como ler</Text>
        <Chevron size={18} color={colors.link} />
      </Pressable>
      {expanded ? (
        <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md }}>
          <Text style={[typography.body, { color: colors.text }]}>{text}</Text>
        </View>
      ) : null}
    </View>
  );
}
