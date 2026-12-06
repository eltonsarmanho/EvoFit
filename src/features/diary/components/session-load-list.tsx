import { StyleSheet, Text, View } from 'react-native';

import type { ProgressionExercise } from '@/features/diary/use-progression';
import { useTheme } from '@/theme/use-theme';

type SessionLoadListProps = { exercises: ProgressionExercise[] };

/** Per exercise, its sessions as "dd/mm — <load>" with the change from the previous one (DIARY-31, DIARY-32). */
export function SessionLoadList({ exercises }: SessionLoadListProps) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={{ gap: spacing.md }}>
      {exercises.map((exercise) => (
        <View key={exercise.id} style={{ gap: spacing.xs }}>
          <Text style={[typography.body, styles.name, { color: colors.text }]}>{exercise.name}</Text>
          {exercise.entries.map((entry) => (
            <View key={entry.date} style={[styles.entry, { gap: spacing.sm }]}>
              <Text style={[typography.body, { color: colors.text }]}>
                {`${entry.date.slice(8, 10)}/${entry.date.slice(5, 7)} — ${entry.text}`}
              </Text>
              {entry.variation !== null ? (
                <Text style={[typography.caption, { color: colors.textMuted }]}>{entry.variation}</Text>
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  name: { fontWeight: '600' },
  entry: { flexDirection: 'row', alignItems: 'baseline' },
});
