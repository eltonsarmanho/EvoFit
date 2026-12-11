import type { UseQueryResult } from '@tanstack/react-query';
import { Pencil } from 'lucide-react-native';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { LineChart } from '@/components/charts/line-chart';
import { Button } from '@/components/ui/button';
import {
  measurementLabel,
  sortMeasurements,
  trendText,
  weightChangeText,
  weightSeries,
  weightSummary,
} from '@/features/evolution/domain/body';
import { downsample } from '@/features/evolution/domain/charts';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import { formatBrDate } from '@/features/training/domain/dates';
import type { Sourced } from '@/features/training/queries';
import type {
  BodyHistory,
  Measurement,
} from '@/services/endpoints/body-composition';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const EMPTY_BODY_TEXT = 'Nenhuma medição registrada ainda.';

type BodyViewProps = {
  read: UseQueryResult<Sourced<BodyHistory>, unknown>;
  onRegister: () => void;
  /** A tap on a row of the list (ECL-08). */
  onEdit: (measurement: Measurement) => void;
};

/** The Corpo view: current weight, change and trend, the weight chart and the list of measurements (EVO-08..11). */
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
  const { colors, spacing, radius, typography } = useTheme();
  const list = sortMeasurements(history.measurements);
  const series = weightSeries(history.measurements);
  // The server summarises the weight; with none given the client series stands in.
  const current =
    history.latest_weight ?? series[series.length - 1]?.value ?? null;
  const change = weightChangeText(history.weight_change);
  const trend = trendText(history.weight_trend);
  const note = [change, trend].filter(Boolean).join(' · ');
  const card = [
    styles.card,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: spacing.md,
      gap: spacing.md,
    },
  ];

  return (
    <View style={{ gap: spacing.lg }}>
      {current !== null ? (
        <View style={card}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Peso atual
          </Text>
          <Text
            accessibilityRole="header"
            style={[typography.title, { color: colors.text }]}
          >
            {`${formatNumber(current)} kg`}
          </Text>
          {note ? (
            <Text style={[typography.body, { color: colors.text }]}>
              {note}
            </Text>
          ) : null}
        </View>
      ) : null}
      {series.length > 0 ? (
        <View style={card}>
          <Text
            accessibilityRole="header"
            style={[typography.heading, { color: colors.text }]}
          >
            Peso
          </Text>
          <LineChart
            series={[
              {
                name: 'Peso (kg)',
                color: 'link',
                points: downsample(series).map((p) => ({
                  x: p.date,
                  y: p.value,
                })),
              },
            ]}
            accessibilityLabel={weightSummary(series)}
            formatValue={(value) => formatNumber(value)}
            formatDate={formatDate}
          />
        </View>
      ) : null}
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
  // Wraps instead of cutting the weight when the system font is large.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  strong: { fontFamily: fonts.textSemibold },
});
