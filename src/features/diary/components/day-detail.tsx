import { StyleSheet, Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { FreeSummary } from '@/features/free-training/components/free-summary';
import { ScheduleDay } from '@/features/diary/components/schedule-day';
import { ExerciseLoadRow } from '@/features/diary/components/exercise-load-row';
import { HeartRateBlock } from '@/features/diary/components/heart-rate-block';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { longDate } from '@/features/diary/domain/calendar';
import type { RemovalState } from '@/features/diary/domain/removal';
import type { DayDetail as DayDetailState } from '@/features/diary/use-day-detail';
import type { DayScheduling } from '@/features/diary/use-day-scheduling';
import type { Conclusion } from '@/features/share/domain/day-share';
import { useTheme } from '@/theme/use-theme';

type DayDetailProps = {
  date: string;
  /** The loaded states only; `invalid` and `loading` belong to the route. */
  detail: Exclude<DayDetailState, { status: 'invalid' | 'loading' }>;
  onOpenTraining: (date: string) => void;
  /** Removing the schedule of the day (DUNS-02..14); absent means the day offers no removal. */
  removal?: DayRemoval;
  /** Scheduling an empty day (SCHD-10 to SCHD-20); absent means the day offers none. */
  scheduling?: DayScheduling;
  /** Sharing the concluded workout (SHARE-01); absent means the day offers none. */
  share?: { state: Conclusion; onShare: () => void };
  /** A concluded workout is opened, not started. */
  concluded?: boolean;
};

export type DayRemoval = {
  /** `none` when the day has no workout: only the result message can show. */
  state: RemovalState | 'none';
  online: boolean;
  busy: boolean;
  message: { ok: boolean; text: string } | null;
  onRemove: () => void;
  /** Reloads `cycle-trainings`, the proof the `unconfirmed` state lacks (DUNS-20). */
  onRetry: () => void;
};

/** Why the day offers no removal (DUNS-03, DUNS-04, DUNS-19, DUNS-20); `loading`, `none` and `removable` say nothing. */
const REMOVAL_NOTICES: Partial<Record<DayRemoval['state'], string>> = {
  concluded: 'Este treino já tem exercícios registrados. Não pode ser desagendado.',
  unsupported: 'Remover agendamento ainda não está disponível.',
  unconfirmed: 'Não foi possível confirmar agora. Tente de novo mais tarde.',
  unknown_loads: 'Não foi possível confirmar as cargas do dia. Tente de novo mais tarde.',
};

const FREE_CONCLUDED = 'Este treino já foi registrado. Não pode ser desagendado.';

/** The day of the diary: workout with registered loads, heart-rate block and "Iniciar treino" or "Abrir treino" (DIARY-15..25). */
export function DayDetail({ date, detail, onOpenTraining, removal, scheduling, share, concluded = false }: DayDetailProps) {
  const { colors, spacing, typography } = useTheme();
  const header = (
    <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
      {longDate(date)}
    </Text>
  );

  const message = <StatusMessage message={removal?.message?.text} tone={removal?.message?.ok ? 'success' : 'danger'} />;

  if (detail.status === 'error') {
    return (
      <View style={{ gap: spacing.lg }}>
        {header}
        <Text accessibilityRole="alert" style={[typography.body, styles.centered, { color: colors.text }]}>
          Não foi possível carregar o dia. Tente de novo.
        </Text>
        {message}
        <Button label="Tentar de novo" onPress={detail.refetch} />
      </View>
    );
  }

  if (detail.status === 'none') {
    return (
      <View style={{ gap: spacing.lg }}>
        {header}
        {message}
        {scheduling ? (
          <ScheduleDay scheduling={scheduling} />
        ) : (
          <Text style={[typography.body, { color: colors.textMuted }]}>Nenhum treino agendado para este dia.</Text>
        )}
        <HeartRateBlock day={detail.heartRate} />
      </View>
    );
  }

  const stale = detail.source === 'cache';
  const unconfirmed = removal?.state === 'unconfirmed';
  // One retry per screen: the copy label, the loads warning and the removal share it (DUNS-20).
  const retry = () => {
    detail.refetch();
    if (unconfirmed) removal.onRetry();
  };
  return (
    <View style={{ gap: spacing.lg }}>
      {header}
      {stale ? <StaleLabel fetchedAt={detail.fetchedAt} onRetry={retry} /> : null}
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        {detail.trainingType}
      </Text>
      {detail.loadsFailed ? (
        <View style={{ gap: spacing.md }}>
          <Text accessibilityRole="alert" style={[typography.body, { color: colors.warning }]}>
            Não foi possível carregar as cargas registradas.
          </Text>
          {stale ? null : <Button label="Tentar de novo" onPress={retry} />}
        </View>
      ) : null}
      {detail.free ? <FreeSummary record={detail.free.record} pending={detail.free.pending} /> : null}
      <View>
        {detail.rows.map((row) => (
          <ExerciseLoadRow key={row.exercise.id} name={row.exercise.exercise_name} category={row.exercise.category} load={row.load} />
        ))}
      </View>
      <HeartRateBlock
        day={detail.heartRate}
        trained={Boolean(detail.free?.record) || detail.rows.some((row) => row.load.kind === 'registered' || row.load.kind === 'pending')}
      />
      {/* A concluded workout is shared first, then opened (UXS-22). */}
      {share?.state === 'done' ? <Button label="Compartilhar treino" onPress={share.onShare} /> : null}
      <Button
        label={concluded ? 'Abrir treino' : 'Iniciar treino'}
        variant={share?.state === 'done' ? 'secondary' : 'primary'}
        onPress={() => onOpenTraining(date)}
      />
      {share?.state === 'partial' ? (
        <Text style={[typography.body, { color: colors.textMuted }]}>Conclua todos os exercícios para compartilhar.</Text>
      ) : null}
      {removal?.state === 'removable' ? (
        <View style={{ gap: spacing.sm }}>
          <Button
            label="Remover agendamento"
            variant="destructive"
            onPress={removal.onRemove}
            loading={removal.busy}
            disabled={!removal.online}
          />
          {removal.online ? null : (
            <Text style={[typography.body, { color: colors.textMuted }]}>Remover precisa de internet.</Text>
          )}
        </View>
      ) : null}
      {removal && REMOVAL_NOTICES[removal.state] ? (
        <Text style={[typography.body, { color: colors.textMuted }]}>
          {detail.free && removal.state === 'concluded' ? FREE_CONCLUDED : REMOVAL_NOTICES[removal.state]}
        </Text>
      ) : null}
      {unconfirmed && !stale && !detail.loadsFailed ? <Button label="Tentar de novo" onPress={retry} /> : null}
      {message}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
});
