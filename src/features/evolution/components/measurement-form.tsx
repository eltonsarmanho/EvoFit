import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { createRef, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { StatusMessage, useAnnounce } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { CancelButton } from '@/components/ui/cancel-button';
import { DateField } from '@/components/ui/date-field';
import { Sheet } from '@/components/ui/sheet';
import { STEP_SIZE, StepButton } from '@/components/ui/step-button';
import { TextAction } from '@/components/ui/text-action';
import { TextField, type TextFieldRef } from '@/components/ui/text-field';
import { useFocusOnOpen } from '@/components/ui/use-focus-on-open';
import {
  BIO_FIELDS,
  editInitial,
  evaluateEdit,
  validateMeasurement,
  type MeasurementErrors,
  type MeasurementInput,
} from '@/features/evolution/domain/body';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import {
  MEASUREMENT_MESSAGES,
  useCreateMeasurement,
} from '@/features/evolution/use-create-measurement';
import { useDeleteMeasurement } from '@/features/evolution/use-delete-measurement';
import {
  EDIT_MESSAGES,
  type MeasurementActionOutcome,
} from '@/features/evolution/use-measurement-action';
import { useUpdateMeasurement } from '@/features/evolution/use-update-measurement';
import { useIsOnline } from '@/features/training/connectivity';
import { formatBrDate, localIsoDate } from '@/features/training/domain/dates';
import type { Measurement } from '@/services/endpoints/body-composition';
import { useTheme } from '@/theme/use-theme';
import { fonts, minTouch } from '@/theme/tokens';

/** The fields and their errors, shared by the new and the edit form; a typed field drops its error. */
function useFields(initial: () => MeasurementInput) {
  const [input, setInput] = useState<MeasurementInput>(initial);
  const [errors, setErrors] = useState<MeasurementErrors>({});
  const [refused, setRefused] = useState<string>();
  const weight = useRef<TextFieldRef>(null);
  const bodyFat = useRef<TextFieldRef>(null);
  const waist = useRef<TextFieldRef>(null);
  const [bioRefs] = useState(() => BIO_FIELDS.map(() => createRef<TextFieldRef>()));
  const [bioOpen, setBioOpen] = useState(false);
  const change = (field: keyof MeasurementInput) => (text: string) => {
    setInput((previous) => ({ ...previous, [field]: text }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setRefused(undefined);
  };
  // The first error of a save is spoken, never the next one while the student fixes it. Each also shows under its input.
  useAnnounce(refused);
  /** Shows the errors of a save and moves to the first refused field. The date is not typed. */
  const refuse = (found: MeasurementErrors) => {
    setErrors(found);
    const bio = BIO_FIELDS.findIndex((field) => found[field.key]);
    setRefused(found.date ?? found.weight ?? found.bodyFat ?? found.waist ?? (bio < 0 ? undefined : found[BIO_FIELDS[bio].key]));
    if (bio >= 0) setBioOpen(true);
    const first = (['weight', 'bodyFat', 'waist'] as const).find((field) => found[field]);
    if (first) ({ weight, bodyFat, waist })[first].current?.focus();
    else if (bio >= 0) bioRefs[bio].current?.focus();
  };
  const toggleBio = () => setBioOpen((open) => !open);
  return { input, errors, refuse, weight, bodyFat, waist, change, bioRefs, bioOpen, toggleBio };
}

function Fields({
  input,
  errors,
  weight,
  bodyFat,
  waist,
  change,
  bioRefs,
  bioOpen,
  toggleBio,
  withoutWeight = false,
}: Omit<ReturnType<typeof useFields>, 'refuse'> & { withoutWeight?: boolean }) {
  const { colors, spacing, typography } = useTheme();
  const Chevron = bioOpen ? ChevronUp : ChevronDown;

  return (
    <>
      <DateField label="Data da medição" value={input.date} onChange={change('date')} error={errors.date} />
      {withoutWeight ? null : (
        <TextField
          ref={weight}
          label="Peso (kg)"
          value={input.weight}
          onChangeText={change('weight')}
          error={errors.weight}
          keyboardType="decimal-pad"
        />
      )}
      <TextField
        ref={bodyFat}
        label="Gordura corporal (%, opcional)"
        value={input.bodyFat}
        onChangeText={change('bodyFat')}
        error={errors.bodyFat}
        keyboardType="decimal-pad"
      />
      <TextField
        ref={waist}
        label="Cintura (cm, opcional)"
        value={input.waist}
        onChangeText={change('waist')}
        error={errors.waist}
        keyboardType="decimal-pad"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Bioimpedância (opcional)"
        accessibilityState={{ expanded: bioOpen }}
        onPress={toggleBio}
        style={{ minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
      >
        <Text style={[typography.body, { color: colors.link, fontFamily: fonts.textSemibold, flexShrink: 1 }]}>
          Bioimpedância (opcional)
        </Text>
        <Chevron size={18} color={colors.link} />
      </Pressable>
      {bioOpen
        ? BIO_FIELDS.map(({ key, label }, index) => (
            <TextField
              key={key}
              ref={bioRefs[index]}
              label={label}
              value={input[key] ?? ''}
              onChangeText={change(key)}
              error={errors[key]}
              keyboardType="decimal-pad"
            />
          ))
        : null}
    </>
  );
}

/** The offline reason and the last failure, read as alerts. */
function Notices({ offline, failure }: { offline: string | null; failure: string | null }) {
  return (
    <>
      <StatusMessage message={offline} tone="text" />
      <StatusMessage message={failure} tone="danger" />
    </>
  );
}

/** Tells the screen a call is running, so nothing closes or swaps the form meanwhile (ECL-13). */
function useReportBusy(busy: boolean, report?: (busy: boolean) => void) {
  useEffect(() => {
    report?.(busy);
    return () => report?.(false);
  }, [busy, report]);
}

type MeasurementFormProps = {
  onBusyChange?: (busy: boolean) => void;
  /** Called with "Medição registrada." only after the server confirmed (EVO-14). */
  onRegistered: (message: string) => void;
  onCancel: () => void;
  /** The latest weight measured, which the form starts from (UXS-32). */
  last?: { weight: number; date: string } | null;
};

const MORE_LABEL = 'Outra data, gordura, cintura e bioimpedância';

/** `72.5` as the student writes it. */
const written = (weight: number) => String(weight).replace('.', ',');

/** The typed weight one step of 0,1 kg up or down, or null when the text is no weight or the step leaves the range. */
function stepWeight(text: string, direction: 1 | -1): string | null {
  const value = Number(text.trim().replace(',', '.'));
  if (text.trim() === '' || !Number.isFinite(value)) return null;
  const next = Math.round((value + direction * 0.1) * 10) / 10;
  return next > 0 && next <= 500 ? written(next) : null;
}

/**
 * A new measurement over the screen (EVO-12..17, UXS-32, UXS-33): the weight first, already filled with the last one,
 * and the rest behind one link. Nothing of it is kept anywhere.
 */
export function MeasurementForm({
  onRegistered,
  onCancel,
  onBusyChange,
  last = null,
}: MeasurementFormProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const online = useIsOnline();
  const { register, pending } = useCreateMeasurement();
  useReportBusy(pending, onBusyChange);
  // The date is read once: it stays what the student sees even if midnight passes (spec, edge case).
  const [today] = useState(() => localIsoDate(new Date()));
  const fields = useFields(() => ({
    date: today,
    weight: last ? written(last.weight) : '',
    bodyFat: '',
    waist: '',
  }));
  const { input, errors, refuse, change, weight: weightRef } = fields;
  const [failure, setFailure] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  // The weight that came filled was asked to be confirmed once (UXS-33).
  const [confirming, setConfirming] = useState<string | null>(null);

  const submit = async () => {
    setFailure(null);
    const { errors: found, payload } = validateMeasurement(
      input,
      localIsoDate(new Date()),
    );
    refuse(found);
    if (payload === null) return;
    // Only the quick case: a weight alone, equal to the last one, may be the filled value saved untouched.
    const untouched = last !== null && payload.weight === last.weight && Object.keys(payload).length === 2;
    if (untouched && confirming !== input.weight) {
      setConfirming(input.weight);
      return;
    }
    const outcome = await register(payload);
    if (outcome.ok) onRegistered(outcome.message);
    else if (outcome.reason !== 'busy') setFailure(outcome.message);
  };

  const step = (direction: 1 | -1) => {
    const next = stepWeight(input.weight, direction);
    if (next !== null) change('weight')(next);
  };
  const typed = input.weight.trim();

  return (
    <Sheet title="Registrar medição" onClose={onCancel} busy={pending}>
      <Text style={[typography.body, { color: colors.textMuted }]}>
        {`Hoje, ${formatDate(today)}${last ? ` · último: ${formatNumber(last.weight)} kg em ${formatDate(last.date)}` : ''}`}
      </Text>
      <View style={{ gap: spacing.xs }}>
        <Text style={[typography.body, styles.center, { color: colors.text }]}>Peso (kg)</Text>
        <View style={[styles.stepper, { gap: spacing.sm }]}>
          <StepButton label="Diminuir 0,1 kg" sign="−" disabled={stepWeight(input.weight, -1) === null} onPress={() => step(-1)} />
          <TextInput
            ref={weightRef}
            accessibilityLabel="Peso (kg)"
            accessibilityHint={errors.weight}
            value={input.weight}
            onChangeText={change('weight')}
            keyboardType="decimal-pad"
            style={[
              typography.title,
              styles.input,
              { color: colors.text, borderColor: errors.weight ? colors.danger : colors.borderStrong, borderRadius: radius.md },
            ]}
          />
          <StepButton label="Aumentar 0,1 kg" sign="+" disabled={stepWeight(input.weight, 1) === null} onPress={() => step(1)} />
        </View>
        {errors.weight ? <Text style={[typography.caption, styles.center, { color: colors.danger }]}>{errors.weight}</Text> : null}
      </View>
      {more ? <Fields {...fields} withoutWeight /> : <TextAction role="button" label={MORE_LABEL} onPress={() => setMore(true)} />}
      <StatusMessage
        message={last && confirming === input.weight ? `É o mesmo peso de ${formatDate(last.date)}. Toque de novo para confirmar.` : null}
        tone="warning"
      />
      <Notices
        offline={online ? null : MEASUREMENT_MESSAGES.offline}
        failure={failure}
      />
      <Button
        label={typed ? `Salvar ${typed} kg` : 'Salvar medição'}
        onPress={() => void submit()}
        loading={pending}
        disabled={!online}
      />
    </Sheet>
  );
}

type EditMeasurementFormProps = {
  measurement: Measurement;
  /** The reloaded history no longer has this measurement. */
  gone: boolean;
  /** Closes the form with what happened: `ok` after the server confirmed, not when the measurement is gone. */
  onDone: (message: string, ok: boolean) => void;
  onCancel: () => void;
  onBusyChange?: (busy: boolean) => void;
};

/** Edits or deletes a stored measurement (ECL-08..14). It keeps the measurement as it was opened. */
export function EditMeasurementForm({
  measurement,
  gone,
  onDone,
  onCancel,
  onBusyChange,
}: EditMeasurementFormProps) {
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();
  const { update, pending: saving } = useUpdateMeasurement();
  const { remove, pending: deleting } = useDeleteMeasurement();
  const [original] = useState(measurement);
  const fields = useFields(() => editInitial(original));
  const [failure, setFailure] = useState<string | null>(null);
  const heading = useFocusOnOpen();
  // Set while an action runs and kept after it succeeds, so its own reload is not read as a vanished measurement.
  const acting = useRef(false);
  const busy = saving || deleting;
  useReportBusy(busy, onBusyChange);
  const { changed } = evaluateEdit(original, fields.input, localIsoDate(new Date()));

  useEffect(() => {
    if (gone && !acting.current) onDone(EDIT_MESSAGES.missing, false);
  }, [gone, busy, onDone]);

  const settle = (outcome: MeasurementActionOutcome) => {
    if (outcome.ok) onDone(outcome.message, true);
    else if (outcome.reason === 'missing') onDone(outcome.message, false);
    else if (outcome.reason !== 'busy') {
      acting.current = false;
      setFailure(outcome.message);
    }
  };

  const save = async () => {
    setFailure(null);
    const { errors, patch } = evaluateEdit(
      original,
      fields.input,
      localIsoDate(new Date()),
    );
    fields.refuse(errors);
    if (patch === null) return;
    acting.current = true;
    settle(await update(original.id, patch));
  };

  const erase = async () => {
    setFailure(null);
    acting.current = true;
    settle(await remove(original.id));
  };

  const confirmDelete = () => {
    const weight =
      original.weight != null ? `${formatNumber(original.weight)} kg` : 'sem peso';
    Alert.alert(
      'Excluir medição?',
      `A medição de ${formatBrDate(original.measurement_date)} (${weight}) será apagada e não pode ser recuperada.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => void erase() },
      ],
      { cancelable: true },
    );
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Text
        ref={heading}
        accessibilityRole="header"
        style={[typography.heading, { color: colors.text }]}
      >
        Editar medição
      </Text>
      <Fields {...fields} />
      <Notices
        offline={online ? null : EDIT_MESSAGES.offline}
        failure={failure}
      />
      <Button
        label="Salvar alterações"
        onPress={() => void save()}
        loading={saving}
        disabled={!online || !changed || deleting}
      />
      <CancelButton onPress={onCancel} disabled={busy} />
      <Button
        label="Excluir medição"
        variant="destructive"
        onPress={confirmDelete}
        loading={deleting}
        disabled={!online || saving}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, minHeight: STEP_SIZE, borderWidth: 1, textAlign: 'center' },
});
