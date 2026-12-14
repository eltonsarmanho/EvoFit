import type { UseQueryResult } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronRight, Pencil } from 'lucide-react-native';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/ui/button';
import { CompositionCard } from '@/features/evolution/components/composition-card';
import {
  measurementLabel,
  sortMeasurements,
  trendText,
  weightChangeText,
  weightSeries,
} from '@/features/evolution/domain/body';
import { latestComposition } from '@/features/evolution/domain/composition';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import { useProfile } from '@/features/profile/queries';
import { formatBrDate } from '@/features/training/domain/dates';
import type { Sourced } from '@/features/training/queries';
import type {
  BodyHistory,
  Measurement,
} from '@/services/endpoints/body-composition';
import { fonts, largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

export const EMPTY_BODY_TEXT = 'Nenhuma medição registrada ainda.';

type BodyViewProps = {
  read: UseQueryResult<Sourced<BodyHistory>, unknown>;
  onRegister: () => void;
  /** A tap on a row of the list (ECL-08). */
  onEdit: (measurement: Measurement) => void;
};

/** The Corpo view: current weight, change and trend, the way to their history and the measurements (EVO-08..11). */
export function BodyView({ read, onRegister, onEdit }: BodyViewProps) {
  const { colors, spacing, typography } = useTheme();

  let body;
  if (read.data) {
    body =
      read.data.data.measurements.length === 0 ? (
        <Text style={[typography.body, { color: colors.textMuted }]}>
          {EMPTY_BODY_TEXT}
        </Text>
      ) : (
        <History history={read.data.data} onEdit={onEdit} />
      );
  } else if (read.isError) {
    body = (
      <View style={{ gap: spacing.md }}>
        <Text
          accessibilityRole="alert"
          style={[typography.body, { color: colors.text }]}
        >
          Não foi possível carregar as medições.
        </Text>
        <Button label="Tentar de novo" onPress={() => void read.refetch()} />
      </View>
    );
  } else {
    body = (
      <ActivityIndicator
        accessibilityLabel="Carregando medições"
        color={colors.primary}
        size="large"
      />
    );
  }

  return (
    <View style={{ gap: spacing.lg }}>
      <Button label="Registrar medição" onPress={onRegister} />
      {body}
    </View>
  );
}

function History({
  history,
  onEdit,
}: {
  history: BodyHistory;
  onEdit: (measurement: Measurement) => void;
}) {
  const { colors, spacing, typography } = useTheme();
  const list = sortMeasurements(history.measurements);
  const composition = latestComposition(list);
  const profile = useProfile().data?.data;
  const series = weightSeries(history.measurements);
  // The server summarises the weight; with none given the client series stands in.
  const current =
    history.latest_weight ?? series[series.length - 1]?.value ?? null;
  const change = weightChangeText(history.weight_change);
  const trend = trendText(history.weight_trend);
  const note = [change, trend].filter(Boolean).join(' · ');
  return (
    <View style={{ gap: spacing.lg }}>
      <SummaryCard
        weight={current}
        note={note}
        weighedOn={series[series.length - 1]?.date}
        sorted={list}
        onPress={() => router.push('/peso-gordura')}
      />
      {composition ? <CompositionCard measurement={composition} profile={profile} /> : null}
      <View style={{ gap: spacing.sm }}>
        <Text
          accessibilityRole="header"
          style={[typography.heading, { color: colors.text }]}
        >
          Medições
        </Text>
        {list.map((measurement) => (
          <MeasurementRow
            key={measurement.id}
            measurement={measurement}
            onPress={() => onEdit(measurement)}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * The current weight and the latest body fat in one card, which opens their history (BFIG-09). The fat says its date
 * when it is not of the same day as the weight.
 */
function SummaryCard({
  weight,
  note,
  weighedOn,
  sorted,
  onPress,
}: {
  weight: number | null;
  /** Change since the first measurement and trend. */
  note: string;
  weighedOn: string | undefined;
  /** Latest first. */
  sorted: Measurement[];
  onPress: () => void;
}) {
  const { colors, spacing, radius, typography } = useTheme();
  // Side by side the two numbers would break in the middle with a large font.
  const large = useFontScale() >= largeText;
  const fatted = sorted.find((m) => m.body_fat_percentage != null);
  const fat = fatted?.body_fat_percentage ?? null;
  const when =
    fatted && weighedOn && fatted.measurement_date !== weighedOn ? `em ${formatDate(fatted.measurement_date)}` : null;

  const spoken = [
    weight !== null && `Peso atual ${formatNumber(weight)} kg${note ? `, ${note}` : ''}.`,
    fat !== null && `Gordura ${formatNumber(fat)}%${when ? ` ${when}` : ''}.`,
  ].filter(Boolean);
  const caption = [typography.caption, { color: colors.textMuted }];
  const number = [typography.title, { color: colors.text }];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken.length ? spoken.join(' ') : 'Peso e gordura'}
      accessibilityHint="Abre o histórico em gráfico"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        styles.tappable,
        {
          backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.md,
        },
      ]}
    >
      <View style={[styles.values, !large && styles.columns, { gap: spacing.lg }]}>
        {weight !== null ? (
          <View style={!large && styles.weight}>
            <Text style={caption}>Peso atual</Text>
            <Text style={number}>{`${formatNumber(weight)} kg`}</Text>
            {note ? <Text style={caption}>{note}</Text> : null}
          </View>
        ) : null}
        {fat !== null ? (
          <View style={!large && styles.fat}>
            <Text style={caption}>Gordura</Text>
            <Text style={number}>{`${formatNumber(fat)}%`}</Text>
            {when ? <Text style={caption}>{when}</Text> : null}
          </View>
        ) : null}
        {spoken.length === 0 ? (
          <Text style={[typography.body, { color: colors.text }]}>Peso e gordura</Text>
        ) : null}
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

/** A row that opens the edit form: the pencil shows it can be tapped; the screen reader gets every value. */
function MeasurementRow({
  measurement,
  onPress,
}: {
  measurement: Measurement;
  onPress: () => void;
}) {
  const { colors, spacing, radius, typography } = useTheme();
  const values = [
    measurement.body_fat_percentage != null &&
      `Gordura ${formatNumber(measurement.body_fat_percentage)}%`,
    measurement.muscle_mass != null &&
      `Massa muscular ${formatNumber(measurement.muscle_mass)} kg`,
    measurement.waist_circumference != null &&
      `Cintura ${formatNumber(measurement.waist_circumference)} cm`,
  ].filter(Boolean);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Editar medição de ${formatBrDate(measurement.measurement_date)}`}
      accessibilityValue={{ text: measurementLabel(measurement) }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        styles.tappable,
        {
          backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
          gap: spacing.md,
        },
      ]}
    >
      <View style={[styles.values, { gap: spacing.xs }]}>
        <View style={[styles.row, { columnGap: spacing.md }]}>
          <Text style={[typography.body, { color: colors.text }]}>
            {formatBrDate(measurement.measurement_date)}
          </Text>
          <Text style={[typography.body, styles.strong, { color: colors.text }]}>
            {measurement.weight != null
              ? `${formatNumber(measurement.weight)} kg`
              : 'Sem peso'}
          </Text>
        </View>
        {values.length > 0 ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {values.join(' · ')}
          </Text>
        ) : null}
      </View>
      <Pencil size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  tappable: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  values: { flex: 1 },
  columns: { flexDirection: 'row' },
  weight: { flex: 3 },
  fat: { flex: 2 },
  // Wraps instead of cutting the weight when the system font is large.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  strong: { fontFamily: fonts.textSemibold },
});
