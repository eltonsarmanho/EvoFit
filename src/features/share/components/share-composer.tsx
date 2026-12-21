import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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
import { exportWidth, releaseArt, saveArt, shareArt, type ArtView, type ExportResult } from '@/features/share/export';
import { useStudentPhoto } from '@/features/share/use-student-photo';
import { largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

type Action = 'share' | 'save';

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
  const fontScale = useFontScale();
  const large = fontScale >= largeText;
  // On a 320 point screen the three model names only fit with a narrower margin.
  const side = window.width < 340 ? spacing.sm : spacing.lg;
  const picture = useRef<ArtView>(null);

  const [tab, setTab] = useState<'art' | 'photo'>('art');
  // The art comes ready: the choices stay closed until the student asks for them (UXS-35).
  const [custom, setCustom] = useState(false);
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
  const [result, setResult] = useState<{ action: Action; kind: ExportResult; of: string } | null>(null);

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

  // Everything that changes the picture: a message about one picture does not stay under another.
  const drawn = JSON.stringify([
    data,
    tab,
    showName,
    showWatch,
    turn,
    format,
    tab === 'art' ? model : [student.photo?.uri, student.style, student.framing, student.look],
  ]);
  const said = result?.of === drawn ? result : null;

  // Each exported picture holds the photo: it goes with the photo and with the screen (SHARE-39).
  useEffect(() => () => releaseArt(), [student.photo?.uri]);
  // The picture on screen when an export ends, which may not be the one it started with.
  const latest = useRef(drawn);
  useLayoutEffect(() => {
    latest.current = drawn;
  }, [drawn]);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  // While a picture is being made, nothing that changes it can be touched.
  const busy = running !== null;

  const run = async (action: Action) => {
    setRunning(action);
    setResult(null);
    const kind = await (action === 'share' ? shareArt(picture, format, () => left.current) : saveArt(picture, format));
    // "Imagem salva." belongs to the picture that was saved. A failure is said over whatever is on screen by then.
    setResult({ action, kind, of: kind === 'done' ? drawn : latest.current });
    setRunning(null);
  };

  const toggles = (
    <>
      {firstName(data.studentName) ? <ToggleRow label={NAME_LABEL} value={showName} onChange={toggleName} disabled={busy} /> : null}
      {data.watch ? <ToggleRow label={WATCH_LABEL} value={showWatch} onChange={setShowWatch} disabled={busy} /> : null}
    </>
  );

  // The way between the two arts and into the choices, side by side or stacked with a large font.
  const ways = (
    <View style={[!large && styles.ways, { gap: spacing.sm }]}>
      <View style={!large && styles.fill}>
        <Button
          label={tab === 'art' ? 'Usar minha foto' : 'Voltar à arte EvoFit'}
          variant="secondary"
          onPress={() => setTab(tab === 'art' ? 'photo' : 'art')}
          disabled={busy}
        />
      </View>
      {pictured ? (
        <View style={!large && styles.fill}>
          <Button label={custom ? 'Fechar opções' : 'Personalizar'} variant="secondary" onPress={() => setCustom(!custom)} disabled={busy} />
        </View>
      ) : null}
    </View>
  );

  const actions = !pictured ? null : (
    <View style={{ gap: spacing.xs }}>
      <StatusMessage
        message={said ? messageOf(said.action, said.kind) : null}
        tone={said?.kind === 'done' ? 'success' : 'danger'}
        variant="caption"
      />
      {said?.kind === 'failed' ? <TextAction label="Tentar de novo" onPress={() => void run(said.action)} /> : null}
      {said?.kind === 'denied' ? <TextAction label="Abrir ajustes" onPress={() => void Linking.openSettings()} /> : null}
      <Button
        label={running === 'share' ? 'Gerando imagem…' : 'Compartilhar'}
        onPress={() => void run('share')}
        loading={running === 'share'}
        disabled={busy}
      />
      <TextAction label={running === 'save' ? 'Salvando…' : 'Salvar imagem'} onPress={() => void run('save')} disabled={busy} />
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
          {tab === 'art' ? (
            <>
              <View style={[styles.frame, { borderColor: colors.border, borderRadius: radius.md }]}>
                <ShareArt width={artWidth} {...art} />
              </View>
              {ways}
              {custom ? (
                <>
                  <SegmentedControl options={MODELS} value={model} onChange={setModel} disabled={busy} />
                  <SegmentedControl options={FORMATS} value={format} onChange={setFormat} disabled={busy} />
                  {model === 'achievement' ? <TextAction label="Trocar frase" onPress={() => setTurn(turn + 1)} disabled={busy} /> : null}
                  {toggles}
                </>
              ) : null}
            </>
          ) : photo ? (
            <>
              <View style={[styles.frame, { borderColor: colors.border, borderRadius: radius.md }]}>
                <PhotoStage student={student} photo={photo} width={artWidth} onTouch={setTouching} locked={busy} {...shown} />
              </View>
              <PhotoChange student={student} busy={busy} />
              {ways}
              {custom ? (
                <>
                  <SegmentedControl
                    options={PHOTO_STYLES}
                    value={student.style}
                    onChange={student.setStyle}
                    grid={fontScale > 1.15}
                    disabled={busy}
                  />
                  <SegmentedControl options={FORMATS} value={format} onChange={setFormat} disabled={busy} />
                  <PhotoControls student={student} onPhrase={() => setTurn(turn + 1)} busy={busy} />
                  {toggles}
                </>
              ) : null}
            </>
          ) : (
            <>
              <PhotoEmpty student={student} />
              {ways}
            </>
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

type ToggleRowProps = { label: string; value: boolean; onChange: (value: boolean) => void; disabled: boolean };

/** The whole row is the target, as in the Configurações of the Perfil. */
function ToggleRow({ label, value, onChange, disabled }: ToggleRowProps) {
  const { colors, spacing, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={[styles.row, { gap: spacing.md }]}>
      <Text style={[typography.body, styles.fill, { color: colors.text }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: colors.primary }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  offstage: { position: 'absolute', top: 0, left: 0 },
  frame: { alignSelf: 'center', borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  ways: { flexDirection: 'row' },
});
