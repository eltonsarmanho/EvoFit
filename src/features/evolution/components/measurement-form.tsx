import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import {
  editInitial,
  evaluateEdit,
  validateMeasurement,
  type MeasurementErrors,
  type MeasurementInput,
} from "@/features/evolution/domain/body";
import { formatNumber } from "@/features/evolution/domain/format";
import {
  MEASUREMENT_MESSAGES,
  useCreateMeasurement,
} from "@/features/evolution/use-create-measurement";
import { useDeleteMeasurement } from "@/features/evolution/use-delete-measurement";
import {
  EDIT_MESSAGES,
  type MeasurementActionOutcome,
} from "@/features/evolution/use-measurement-action";
import { useUpdateMeasurement } from "@/features/evolution/use-update-measurement";
import { useIsOnline } from "@/features/training/connectivity";
import { formatBrDate, localIsoDate } from "@/features/training/domain/dates";
import type { Measurement } from "@/services/endpoints/body-composition";
import { useTheme } from "@/theme/use-theme";

/** The four fields and their errors, shared by the new and the edit form; a typed field drops its error. */
function useFields(initial: () => MeasurementInput) {
  const [input, setInput] = useState<MeasurementInput>(initial);
  const [errors, setErrors] = useState<MeasurementErrors>({});
  const change = (field: keyof MeasurementInput) => (text: string) => {
    setInput((previous) => ({ ...previous, [field]: text }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };
  return { input, errors, setErrors, change };
}

function Fields({
  input,
  errors,
  change,
}: Pick<ReturnType<typeof useFields>, "input" | "errors" | "change">) {
  return (
    <>
      <TextField
        label="Data (AAAA-MM-DD)"
        value={input.date}
        onChangeText={change("date")}
        error={errors.date}
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
      />
      <TextField
        label="Peso (kg)"
        value={input.weight}
        onChangeText={change("weight")}
        error={errors.weight}
        keyboardType="decimal-pad"
      />
      <TextField
        label="Gordura corporal (%, opcional)"
        value={input.bodyFat}
        onChangeText={change("bodyFat")}
        error={errors.bodyFat}
        keyboardType="decimal-pad"
      />
      <TextField
        label="Cintura (cm, opcional)"
        value={input.waist}
        onChangeText={change("waist")}
        error={errors.waist}
        keyboardType="decimal-pad"
      />
    </>
  );
}

/** The offline reason and the last failure, read as alerts. */
function Notices({ offline, failure }: { offline: string | null; failure: string | null }) {
  const { colors, typography } = useTheme();
  return (
    <>
      {offline ? (
        <Text
          accessibilityRole="alert"
          style={[typography.body, { color: colors.text }]}
        >
          {offline}
        </Text>
      ) : null}
      {failure ? (
        <Text
          accessibilityRole="alert"
          style={[typography.body, { color: colors.danger }]}
        >
          {failure}
        </Text>
      ) : null}
    </>
  );
}

function CancelButton({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  const { colors, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Cancelar"
      onPress={onPress}
      disabled={disabled}
      style={styles.cancel}
    >
      <Text style={[typography.body, { color: colors.textMuted }]}>
        Cancelar
      </Text>
    </Pressable>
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
};

/** Form of a new measurement: date (today), weight, fat and waist (EVO-12..17). Nothing of it is kept anywhere. */
export function MeasurementForm({
  onRegistered,
  onCancel,
  onBusyChange,
}: MeasurementFormProps) {
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();
  const { register, pending } = useCreateMeasurement();
  useReportBusy(pending, onBusyChange);
  // The date is read once: it stays what the student sees even if midnight passes (spec, edge case).
  const fields = useFields(() => ({
    date: localIsoDate(new Date()),
    weight: "",
    bodyFat: "",
    waist: "",
  }));
  const { input, setErrors } = fields;
  const [failure, setFailure] = useState<string | null>(null);

  const submit = async () => {
    setFailure(null);
    const { errors: found, payload } = validateMeasurement(
      input,
      localIsoDate(new Date()),
    );
    setErrors(found);
    if (payload === null) return;
    const outcome = await register(payload);
    if (outcome.ok) onRegistered(outcome.message);
    else if (outcome.reason !== "busy") setFailure(outcome.message);
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Text
        accessibilityRole="header"
        style={[typography.heading, { color: colors.text }]}
      >
        Registrar medição
      </Text>
      <Fields {...fields} />
      <Notices
        offline={online ? null : MEASUREMENT_MESSAGES.offline}
        failure={failure}
      />
      <Button
        label="Salvar medição"
        onPress={() => void submit()}
        loading={pending}
        disabled={!online}
      />
      <CancelButton onPress={onCancel} disabled={pending} />
    </View>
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
    else if (outcome.reason === "missing") onDone(outcome.message, false);
    else if (outcome.reason !== "busy") {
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
    fields.setErrors(errors);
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
      original.weight != null ? `${formatNumber(original.weight)} kg` : "sem peso";
    Alert.alert(
      "Excluir medição?",
      `A medição de ${formatBrDate(original.measurement_date)} (${weight}) será apagada e não pode ser recuperada.`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Excluir", style: "destructive", onPress: () => void erase() },
      ],
      { cancelable: true },
    );
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Text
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
  cancel: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});
