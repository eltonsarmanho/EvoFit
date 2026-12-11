import { StyleSheet, Text, View } from 'react-native';

import { compareProgress, spokenProgress, summarizeProgress, type ProgressPoint } from '@/features/diary/domain/progress';
import type { ProgressionExercise } from '@/features/diary/use-progression';
import { fonts, largeText } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

type ExerciseProgressListProps = { exercises: ProgressionExercise[] };

// Fixed columns, grown with the font, so the two bars of a card start and end at the same places.
const DATE_WIDTH = 48;
const LOAD_WIDTH = 104;

/** Per exercise, how far the load went from the first record to the last, in words and in two bars (PROG-01..07). */
export function ExerciseProgressList({ exercises }: ExerciseProgressListProps) {
  const { colors, spacing, typography } = useTheme();
  const items = exercises.map((exercise) => ({ ...exercise, progress: compareProgress(exercise.entries) }));
  const summary = summarizeProgress(items.map((item) => item.progress));

  return (
    <View style={{ gap: spacing.md }}>
      {summary ? <Text style={[typography.body, styles.strong, { color: colors.text }]}>{summary}</Text> : null}
      {items.map(({ id, name, progress }) => (
        <View
          key={id}
          accessible
          accessibilityLabel={spokenProgress(name, progress)}
          style={[styles.item, { gap: spacing.xs, paddingTop: spacing.md, borderTopColor: colors.border }]}>
          <Text style={[typography.body, styles.strong, { color: colors.text }]}>{name}</Text>
          {progress.verdict ? (
            <Text style={[typography.body, { color: progress.trend === 'up' ? colors.success : colors.textMuted }]}>
              {progress.verdict}
            </Text>
          ) : null}
          {progress.points.map((point) => (
            <Point key={point.date} point={point} testID={`bar-${id}-${point.date}`} />
          ))}
        </View>
      ))}
    </View>
  );
}

function Point({ point, testID }: { point: ProgressPoint; testID: string }) {
  const { colors, spacing, radius, typography } = useTheme();
  const scale = useFontScale();
  const stacked = scale >= largeText;
  const date = (
    <Text style={[typography.caption, { color: colors.textMuted }, !stacked && { width: DATE_WIDTH * scale }]}>
      {`${point.date.slice(8, 10)}/${point.date.slice(5, 7)}`}
    </Text>
  );
  const load = (
    <Text style={[typography.body, { color: colors.text }, !stacked && [styles.load, { width: LOAD_WIDTH * scale }]]}>
      {point.text}
    </Text>
  );
  // An empty track keeps the columns in place when there is no bar (bodyweight or text that is not a weight).
  const bar = (
    <View style={[!stacked && styles.fill, styles.track, { height: spacing.sm, borderRadius: radius.sm }]}>
      {point.share !== null ? (
        <View
          testID={testID}
          style={{ width: `${point.share * 100}%`, height: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.primary }}
        />
      ) : null}
    </View>
  );

  return stacked ? (
    <View style={{ gap: spacing.xs }}>
      <View style={[styles.wrap, { gap: spacing.sm }]}>
        {date}
        {load}
      </View>
      {bar}
    </View>
  ) : (
    <View style={[styles.row, { gap: spacing.sm }]}>
      {date}
      {bar}
      {load}
    </View>
  );
}

const styles = StyleSheet.create({
  strong: { fontFamily: fonts.textSemibold },
  item: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
  fill: { flex: 1 },
  track: { overflow: 'hidden' },
  load: { textAlign: 'right' },
});
