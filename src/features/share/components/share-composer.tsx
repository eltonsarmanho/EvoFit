import { useRef, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { PhotoArt } from '@/features/share/components/art/photo/photo-art';
import { ShareArt } from '@/features/share/components/art/share-art';
import { PhotoChange, PhotoControls, PhotoEmpty } from '@/features/share/components/photo-panel';
import { PhotoStage } from '@/features/share/components/photo-stage';
import { PHOTO_STYLES } from '@/features/share/domain/photo';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FORMATS,
  MODELS,
  firstName,
  phraseFor,
  type ShareData,
  type ShareFormat,
  type ShareModel,
} from '@/features/share/domain/share-data';
import { exportWidth, saveArt, shareArt, type ArtView, type ExportResult } from '@/features/share/export';
import { useStudentPhoto } from '@/features/share/use-student-photo';
import { largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

type Action = 'share' | 'save';

const TABS = [
  { id: 'art', label: 'Arte EvoFit' },
  { id: 'photo', label: 'Minha foto' },
] as const;

const NAME_LABEL = 'Mostrar meu nome';
const WATCH_LABEL = 'Mostrar dados do relógio';

const DENIED = 'Para salvar, libere o acesso às fotos nos ajustes do aparelho. Compartilhar continua disponível.';
const UNAVAILABLE = 'Este aparelho não abre o compartilhamento. Use "Salvar imagem".';

/** What each result says. A sent share says nothing: the sheet does not tell whether the student sent it. */
function messageOf(action: Action, result: ExportResult): string | null {
  if (result === 'done') return action === 'save' ? 'Imagem salva.' : null;
  if (result === 'denied') return DENIED;
  if (result === 'unavailable') return UNAVAILABLE;
  return action === 'save' ? 'Não foi possível salvar a imagem.' : 'Não foi possível gerar a imagem.';
}

/** The EvoFit art or the photo of the student: preview, choices and the two actions, over a hidden full-size copy. */
export function ShareComposer({
  data,
  header,
  initialShowName = true,
  onShowNameChange,
}: {
  data: ShareData;
  header?: ReactNode;
  initialShowName?: boolean;
  onShowNameChange?: (show: boolean) => void;
}) {
  const { colors, spacing, radius } = useTheme();
  const window = useWindowDimensions();
  const large = useFontScale() >= largeText;
  // On a 320 point screen the three model names only fit with a narrower margin.
  const side = window.width < 340 ? spacing.sm : spacing.lg;
  const picture = useRef<ArtView>(null);

  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('art');
  const [touching, setTouching] = useState(false);
  const [model, setModel] = useState<ShareModel>('achievement');
  const [format, setFormat] = useState<ShareFormat>('story');
  const [showName, setShowName] = useState(initialShowName);
  const toggleName = (show: boolean) => {
    setShowName(show);
    onShowNameChange?.(show);
  };
  const [showWatch, setShowWatch] = useState(true);
  const [turn, setTurn] = useState(0);
  const [running, setRunning] = useState<Action | null>(null);
  const [result, setResult] = useState<{ action: Action; kind: ExportResult } | null>(null);

  const student = useStudentPhoto(format);
  const phrase = phraseFor(data.date, turn);
  const art = { data, model, format, showName, showWatch, phrase };
  // The photo art exists only with a photo: without one there is nothing to send or save.
  const photo = tab === 'photo' ? student.photo : null;
  const pictured = tab === 'art' || photo !== null;
  const shown = { data, format, showName, showWatch, phrase };

  // The whole picture fits on the screen: a story is limited by the height, a square by the width.
  const available = Math.min(window.width - spacing.lg * 2, 420);
  const byHeight = (window.height * 0.52 * CANVAS_WIDTH) / CANVAS_HEIGHT[format];
  const artWidth = Math.floor(Math.min(available, byHeight));

  const run = async (action: Action) => {
    setRunning(action);
    setResult(null);
    const kind = await (action === 'share' ? shareArt : saveArt)(picture, format);
    setResult({ action, kind });
    setRunning(null);
  };

  // A message about one picture does not stay under another.
  const open = (next: typeof tab) => {
    setTab(next);
    setResult(null);
  };

  const toggles = (
    <>
      {firstName(data.studentName) ? <ToggleRow label={NAME_LABEL} value={showName} onChange={toggleName} /> : null}
      {data.watch ? <ToggleRow label={WATCH_LABEL} value={showWatch} onChange={setShowWatch} /> : null}
    </>
  );

  const actions = !pictured ? null : (
    <View style={{ gap: spacing.xs }}>
      <StatusMessage
        message={result ? messageOf(result.action, result.kind) : null}
        tone={result?.kind === 'done' ? 'success' : 'danger'}
        variant="caption"
      />
      {result?.kind === 'failed' ? <TextAction label="Tentar de novo" onPress={() => void run(result.action)} /> : null}
      {result?.kind === 'denied' ? <TextAction label="Abrir ajustes" onPress={() => void Linking.openSettings()} /> : null}
      <Button
        label={running === 'share' ? 'Gerando imagem…' : 'Compartilhar'}
        onPress={() => void run('share')}
        loading={running === 'share'}
        disabled={running !== null}
      />
      <TextAction label={running === 'save' ? 'Salvando…' : 'Salvar imagem'} onPress={() => void run('save')} disabled={running !== null} />
    </View>
  );

  return (
    <View style={[styles.fill, styles.clip]}>
      {/* The copy that is exported, under the screen: never seen, touched or read aloud. */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.offstage}>
        {photo ? (
          <PhotoArt
            ref={picture}
            width={exportWidth()}
            photo={photo}
            framing={student.framing}
            style={student.style}
            look={student.look}
            {...shown}
          />
        ) : tab === 'art' ? (
          <ShareArt ref={picture} width={exportWidth()} {...art} />
        ) : null}
      </View>
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        <ScrollView
          scrollEnabled={!touching}
          contentContainerStyle={{ paddingHorizontal: side, paddingVertical: spacing.lg, gap: spacing.md }}>
          {header}
          <SegmentedControl options={TABS} value={tab} onChange={open} />
          {tab === 'art' ? (
            <>
              <View style={[styles.frame, { borderColor: colors.border, borderRadius: radius.md }]}>
                <ShareArt width={artWidth} {...art} />
              </View>
              <SegmentedControl options={MODELS} value={model} onChange={setModel} />
              <SegmentedControl options={FORMATS} value={format} onChange={setFormat} />
              {model === 'achievement' ? <TextAction label="Trocar frase" onPress={() => setTurn(turn + 1)} /> : null}
              {toggles}
            </>
          ) : photo ? (
            <>
              <View style={[styles.frame, { borderColor: colors.border, borderRadius: radius.md }]}>
                <PhotoStage student={student} photo={photo} width={artWidth} onTouch={setTouching} {...shown} />
              </View>
              <SegmentedControl options={PHOTO_STYLES} value={student.style} onChange={student.setStyle} />
              <SegmentedControl options={FORMATS} value={format} onChange={setFormat} />
              <PhotoControls student={student} onPhrase={() => setTurn(turn + 1)} />
              {toggles}
              <PhotoChange student={student} />
            </>
          ) : (
            <PhotoEmpty student={student} />
          )}
          {large ? actions : null}
        </ScrollView>
        {large || !pictured ? null : (
          <View style={{ paddingHorizontal: side, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
            {actions}
          </View>
        )}
      </View>
    </View>
  );
}

/** The whole row is the target, as in the Configurações of the Perfil. */
function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors, spacing, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={[styles.row, { gap: spacing.md }]}>
      <Text style={[typography.body, styles.fill, { color: colors.text }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  offstage: { position: 'absolute', top: 0, left: 0 },
  frame: { alignSelf: 'center', borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
});
