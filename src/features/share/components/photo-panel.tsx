import { Alert, Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { ZOOM_STEP } from '@/features/share/components/photo-stage';
import { FRAMES, INKS, MAX_ZOOM, zoomPhoto, type PhotoStyle } from '@/features/share/domain/photo';
import type { PhotoProblem, StudentPhoto } from '@/features/share/use-student-photo';
import { useTheme } from '@/theme/use-theme';

const PROBLEMS: Record<PhotoProblem, string> = {
  denied: 'Para tirar a foto, libere a câmera nos ajustes do aparelho. Escolher da galeria continua disponível.',
  failed: 'Não foi possível abrir a foto. Tente de novo.',
};

const HINTS: Record<PhotoStyle, string> = {
  footer: 'Arraste a foto para enquadrar. Use dois dedos para aproximar.',
  stamp: 'Arraste o carimbo ou a foto. Use dois dedos para aproximar.',
  cover: 'Arraste a foto para enquadrar. Use dois dedos para aproximar.',
  frame: 'Arraste a foto dentro da moldura. Use dois dedos para aproximar.',
};

function Problem({ problem }: { problem: PhotoProblem | null }) {
  return (
    <View>
      <StatusMessage message={problem ? PROBLEMS[problem] : null} tone="warning" variant="caption" style={styles.centered} />
      {problem === 'denied' ? <TextAction label="Abrir ajustes" onPress={() => void Linking.openSettings()} /> : null}
    </View>
  );
}

/** Before there is a photo: what it is for, where it stays and the two ways to get one (SHARE-29). */
export function PhotoEmpty({ student }: { student: StudentPhoto }) {
  const { colors, spacing, radius, typography } = useTheme();
  return (
    <View style={[styles.empty, { borderColor: colors.borderStrong, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }]}>
      <Text accessibilityRole="header" style={[typography.heading, styles.centered, { color: colors.text }]}>
        Coloque sua foto no treino
      </Text>
      <Text style={[typography.body, styles.centered, { color: colors.textMuted }]}>
        Selfie no espelho, o aparelho, o pós-treino. A foto fica só no seu aparelho: o EvoFit não envia nem guarda.
      </Text>
      <Button label="Tirar foto" onPress={() => void student.pick('camera')} disabled={student.picking} />
      <Button label="Escolher da galeria" variant="secondary" onPress={() => void student.pick('gallery')} disabled={student.picking} />
      <Problem problem={student.problem} />
    </View>
  );
}

/** What adjusts the photo and the chosen style, each a single tap (SHARE-32, SHARE-33, SHARE-34). */
export function PhotoControls({ student, onPhrase, busy }: { student: StudentPhoto; onPhrase: () => void; busy: boolean }) {
  const { colors, spacing, typography } = useTheme();
  const { style, look, framing, setFraming } = student;
  const zoom = (by: number) => setFraming((current) => zoomPhoto(current, current.zoom + by));

  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={[typography.caption, styles.centered, { color: colors.textMuted }]}>{HINTS[style]}</Text>
      <View style={[styles.row, { gap: spacing.lg }]}>
        <TextAction label="Afastar" onPress={() => zoom(-ZOOM_STEP)} disabled={busy || framing.zoom <= 1} />
        <TextAction label="Aproximar" onPress={() => zoom(ZOOM_STEP)} disabled={busy || framing.zoom >= MAX_ZOOM} />
      </View>
      <View style={[styles.row, { columnGap: spacing.lg }]}>
        {style === 'stamp' ? (
          <>
            <TextAction label="Trocar carimbo" onPress={student.nextStamp} disabled={busy} />
            <TextAction label={`Cor: ${INKS[look.ink].label}`} onPress={student.nextInk} disabled={busy} />
            <TextAction label="Mudar de lugar" onPress={student.moveStamp} disabled={busy} />
          </>
        ) : null}
        {style === 'cover' || style === 'frame' ? <TextAction label="Trocar frase" onPress={onPhrase} disabled={busy} /> : null}
        {style === 'frame' ? <TextAction label={`Moldura: ${FRAMES[look.frame].label}`} onPress={student.nextFrame} disabled={busy} /> : null}
      </View>
    </View>
  );
}

/** "Trocar foto" asks where from in the system dialog and "Remover foto" goes back to the start (SHARE-40). */
export function PhotoChange({ student, busy }: { student: StudentPhoto; busy: boolean }) {
  const { spacing } = useTheme();
  const change = () =>
    Alert.alert('Trocar foto', undefined, [
      { text: 'Tirar foto', onPress: () => void student.pick('camera') },
      { text: 'Escolher da galeria', onPress: () => void student.pick('gallery') },
      { text: 'Cancelar', style: 'cancel' },
    ]);

  return (
    <View>
      <View style={[styles.row, { gap: spacing.lg }]}>
        <TextAction label="Trocar foto" onPress={change} disabled={student.picking || busy} />
        <TextAction label="Remover foto" onPress={student.remove} disabled={student.picking || busy} />
      </View>
      <Problem problem={student.problem} />
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { borderWidth: 2, borderStyle: 'dashed' },
  centered: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
