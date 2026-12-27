import { CircleQuestionMark, Equal, Flag, TrendingDown, TrendingUp } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import {
  byChange,
  compareProgress,
  GROUPS,
  summarizeProgress,
  type ExerciseProgress,
  type ProgressGroup,
} from '@/features/diary/domain/progress';
import type { ProgressionExercise } from '@/features/diary/use-progression';
import { fonts, groupTint, largeText } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

type ExerciseProgressListProps = {
  exercises: ProgressionExercise[];
  /** What is compared, under the summary (CRG-21). */
  caption: string;
};

const HEADINGS = {
  up: { title: 'Subiram', Icon: TrendingUp, color: 'success' },
  down: { title: 'Caíram', Icon: TrendingDown, color: 'warning' },
  same: { title: 'Sem mudança', Icon: Equal, color: 'textMuted' },
  other: { title: 'Sem comparação', Icon: CircleQuestionMark, color: 'textMuted' },
  first: { title: 'Primeiro registro', Icon: Flag, color: 'textMuted' },
} as const;

type Item = { id: number; name: string; progress: ExerciseProgress };

/** The exercises by what happened to their load, two lines each (CRG-06..21). */
export function ExerciseProgressList({ exercises, caption }: ExerciseProgressListProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const items: Item[] = exercises.map(({ id, name, entries }) => ({ id, name, progress: compareProgress(entries) }));
  const summary = summarizeProgress(items.map((item) => item.progress));

  return (
    <View style={{ gap: spacing.md }}>
      <View>
        {summary ? <Text style={[typography.body, styles.strong, { color: colors.text }]}>{summary}</Text> : null}
        <Text style={[typography.caption, { color: colors.textMuted }]}>{caption}</Text>
      </View>
      {items.length > 0 ? (
        <View
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}>
          {GROUPS.map((group) => {
            const members = items.filter((item) => item.progress.group === group).sort((a, b) => byChange(a.progress, b.progress));
            return members.length > 0 ? <Group key={group} group={group} members={members} /> : null;
          })}
        </View>
      ) : null}
    </View>
  );
}

function Group({ group, members }: { group: ProgressGroup; members: Item[] }) {
  const { colors, spacing, typography } = useTheme();
  const { title, Icon, color } = HEADINGS[group];
  const tone = colors[color];

  return (
    <View>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${title}, ${members.length}`}
        style={[styles.heading, { gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}>
        <View testID={`group-tint-${group}`} style={[StyleSheet.absoluteFill, { backgroundColor: tone, opacity: groupTint }]} />
        <View testID={`group-icon-${group}`}>
          <Icon size={18} color={tone} strokeWidth={2.5} />
        </View>
        <Text style={[typography.body, styles.strong, styles.fill, { color: tone }]}>{title}</Text>
        <Text style={[typography.body, styles.strong, { color: tone }]}>{members.length}</Text>
      </View>
      {members.map((item, index) => (
        <Row key={item.id} item={item} tone={tone} divided={index > 0} />
      ))}
    </View>
  );
}

function Row({ item: { id, name, progress }, tone, divided }: { item: Item; tone: string; divided: boolean }) {
  const { colors, spacing, typography } = useTheme();
  const stacked = useFontScale() >= largeText;

  return (
    <View
      testID={`exercise-${id}`}
      accessible
      accessibilityLabel={`${name}. ${progress.spoken}`}
      style={[
        { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
        divided && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
      ]}>
      <View testID={`exercise-head-${id}`} style={{ flexDirection: stacked ? 'column' : 'row', columnGap: spacing.md }}>
        <Text style={[typography.body, !stacked && styles.fill, { color: colors.text }]}>{name}</Text>
        {progress.badge ? <Text style={[typography.body, styles.strong, { color: tone }]}>{progress.badge}</Text> : null}
      </View>
      <View style={[styles.wrap, { columnGap: spacing.md }]}>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{progress.loads}</Text>
        {progress.best ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>{`Melhor: ${progress.best}`}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strong: { fontFamily: fonts.textSemibold },
  fill: { flex: 1 },
  card: { borderWidth: 1, overflow: 'hidden' },
  heading: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
