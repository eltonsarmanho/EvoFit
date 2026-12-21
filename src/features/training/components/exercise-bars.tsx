import { Pressable, StyleSheet, Text, View } from 'react-native';

import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type ExerciseBarsProps = {
  exercises: { id: number; name: string; done: boolean }[];
  /** The page in view; the count of exercises is the summary. */
  current: number;
  onSelect: (position: number) => void;
};

/** The exercises of the workout as segments to tap, with where the student is and how many are done (UXS-03). */
export function ExerciseBars({ exercises, current, onSelect }: ExerciseBarsProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const total = exercises.length;
  const done = exercises.filter((exercise) => exercise.done).length;
  const muted = [typography.caption, { color: colors.textMuted }];

  return (
    <View>
      <View accessibilityLabel={`${done} de ${total} exercícios feitos`} style={[styles.row, { gap: spacing.xs }]}>
        {exercises.map((exercise, position) => (
          <Pressable
            key={exercise.id}
            accessibilityRole="button"
            accessibilityLabel={`Exercício ${position + 1}: ${exercise.name}${exercise.done ? ', feito' : ''}`}
            accessibilityState={{ selected: position === current }}
            onPress={() => onSelect(position)}
            style={styles.target}>
            {/* The one in view is taller, so it is not told by color alone. */}
            <View
              style={{
                height: position === current ? 10 : 6,
                borderRadius: radius.pill,
                backgroundColor: exercise.done ? colors.success : position === current ? colors.link : colors.borderStrong,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={[styles.info, { columnGap: spacing.md }]}>
        <Text style={muted}>{current === total ? 'Resumo do treino' : `Exercício ${current + 1} de ${total}`}</Text>
        <Text style={muted}>{`${done} ${done === 1 ? 'feito' : 'feitos'}`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  target: { flex: 1, minHeight: minTouch, justifyContent: 'center' },
  info: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});
