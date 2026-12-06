import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import {
  validateMeasurement,
  type MeasurementErrors,
  type MeasurementInput,
} from "@/features/evolution/domain/body";
import {
  MEASUREMENT_MESSAGES,
  useCreateMeasurement,
} from "@/features/evolution/use-create-measurement";
import { useIsOnline } from "@/features/training/connectivity";
import { localIsoDate } from "@/features/training/domain/dates";
import { useTheme } from "@/theme/use-theme";

type MeasurementFormProps = {
  /** Called with "Medição registrada." only after the server confirmed (EVO-14). */
  onRegistered: (message: string) => void;
  onCancel: () => void;
};

/** Form of a new measurement: date (today), weight, fat and waist (EVO-12..17). Nothing of it is kept anywhere. */
export function MeasurementForm({
  onRegistered,
  onCancel,
}: MeasurementFormProps) {
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();
  const { register, pending } = useCreateMeasurement();
  // The date is read once: it stays what the student sees even if midnight passes (spec, edge case).
  const [input, setInput] = useState<MeasurementInput>(() => ({
    date: localIsoDate(new Date()),
    weight: "",
    bodyFat: "",
    waist: "",
  }));
  const [errors, setErrors] = useState<MeasurementErrors>({});
  const [failure, setFailure] = useState<string | null>(null);

  const change = (field: keyof MeasurementInput) => (text: string) => {
    setInput((previous) => ({ ...previous, [field]: text }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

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
      {!online ? (
        <Text
          accessibilityRole="alert"
          style={[typography.body, { color: colors.text }]}
        >
          {MEASUREMENT_MESSAGES.offline}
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
      <Button
        label="Salvar medição"
        onPress={() => void submit()}
        loading={pending}
        disabled={!online}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cancelar"
        onPress={onCancel}
        disabled={pending}
        style={styles.cancel}
      >
        <Text style={[typography.body, { color: colors.textMuted }]}>
          Cancelar
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cancel: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});
