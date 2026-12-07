import { Check } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FormTitle } from '@/components/ui/form-title';
import { StatusMessage, useAnnounce } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { CancelButton } from '@/components/ui/cancel-button';
import { TextField, type TextFieldRef } from '@/components/ui/text-field';
import {
  GENDERS,
  maskDate,
  PROFILE_COPY,
  profileChanges,
  type ProfileErrors,
  type ProfileForm,
  toForm,
} from '@/features/profile/domain';
import { useSaveProfile } from '@/features/profile/use-save-profile';
import { useIsOnline } from '@/features/training/connectivity';
import type { Profile } from '@/services/endpoints/profile';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const GENDER_OPTIONS = [...GENDERS, { id: '', label: PROFILE_COPY.notInformed }];

type EditProfileFormProps = {
  profile: Profile;
  /** Called only after the server confirmed. */
  onSaved: () => void;
  onCancel: () => void;
  /** Tells the screen a call is running, so the Android back does not close the form meanwhile. */
  onBusyChange: (busy: boolean) => void;
};

export function EditProfileForm({ profile, onSaved, onCancel, onBusyChange }: EditProfileFormProps) {
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();
  const { save, pending } = useSaveProfile();
  // What the form started from: a reload behind it never changes what counts as "changed".
  const [initial] = useState(() => toForm(profile));
  const [form, setForm] = useState<ProfileForm>(initial);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const nameInput = useRef<TextFieldRef>(null);
  const birthdateInput = useRef<TextFieldRef>(null);
  const heightInput = useRef<TextFieldRef>(null);
  const weightInput = useRef<TextFieldRef>(null);
  const [refused, setRefused] = useState<string>();
  useAnnounce(refused);

  useEffect(() => {
    onBusyChange(pending);
    return () => onBusyChange(false);
  }, [pending, onBusyChange]);

  const set = (key: keyof ProfileForm) => (value: string) => {
    setRefused(undefined);
    setForm((old) => ({ ...old, [key]: value }));
  };

  const submit = async () => {
    if (!online || pending) return;
    const { patch, errors: found } = profileChanges(initial, form, new Date());
    setErrors(found);
    setRefused(Object.values(found)[0]);
    setFailure(null);
    const refused = (['name', 'birthdate', 'height', 'weight'] as const).find((key) => found[key]);
    if (refused) {
      ({ name: nameInput, birthdate: birthdateInput, height: heightInput, weight: weightInput })[refused].current?.focus();
    }
    if (Object.keys(found).length > 0) return;
    if (Object.keys(patch).length === 0) return onCancel();
    const saved = await save(patch);
    if (saved) onSaved();
    else if (saved === false) setFailure(PROFILE_COPY.saveFailed);
  };

  return (
    <View style={{ gap: spacing.md }}>
      <FormTitle>Editar dados</FormTitle>
      <TextField
        ref={nameInput}
        label="Nome"
        value={form.name}
        onChangeText={set('name')}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        editable={!pending}
      />
      <TextField
        ref={birthdateInput}
        label="Data de nascimento (DD/MM/AAAA)"
        value={form.birthdate}
        onChangeText={(text) => set('birthdate')(maskDate(text))}
        error={errors.birthdate}
        keyboardType="number-pad"
        editable={!pending}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel="Sexo">
        <Text style={[typography.caption, { color: colors.textMuted }]}>Sexo</Text>
        {GENDER_OPTIONS.map(({ id, label }) => {
          const checked = form.gender === id;
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked, disabled: pending }}
              disabled={pending}
              onPress={() => set('gender')(id)}
              style={[styles.option, { gap: spacing.sm }]}>
              {/* The mark, not only the weight of the text, tells which one is chosen. */}
              <View style={[styles.mark, { borderColor: checked ? colors.primary : colors.textMuted }]}>
                {checked ? <Check size={16} color={colors.primary} /> : null}
              </View>
              <Text style={[typography.body, styles.fill, { color: colors.text }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextField
        ref={heightInput}
        label="Altura (cm)"
        value={form.height}
        onChangeText={set('height')}
        error={errors.height}
        keyboardType="decimal-pad"
        editable={!pending}
      />
      <TextField
        ref={weightInput}
        label="Peso (kg)"
        value={form.weight}
        onChangeText={set('weight')}
        error={errors.weight}
        keyboardType="decimal-pad"
        editable={!pending}
      />
      <StatusMessage message={failure} tone="danger" />
      {online ? null : <Text style={[typography.caption, { color: colors.textMuted }]}>{PROFILE_COPY.needsInternet}</Text>}
      <Button label="Salvar" onPress={() => void submit()} loading={pending} disabled={!online} />
      <CancelButton onPress={onCancel} disabled={pending} />
    </View>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  mark: { width: 24, height: 24, borderWidth: 2, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
});
