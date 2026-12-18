import type { Ref } from 'react';
import { Image, StyleSheet, View, type TextStyle, type ViewProps } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ArtLogo, ArtText, SpeedBars } from '@/features/share/components/art/parts';
import { Stamp } from '@/features/share/components/art/photo/stamp';
import {
  coverPhoto,
  describePhotoArt,
  footerNumbers,
  FRAMES,
  INKS,
  photoBox,
  photoLines,
  shortShareDate,
  STAMPS,
  stampRing,
  weekdayName,
  type Framing,
  type Photo,
  type PhotoStyle,
  type Point,
} from '@/features/share/domain/photo';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  firstName,
  headline,
  watchStats,
  type ShareData,
  type ShareFormat,
} from '@/features/share/domain/share-data';
import type { ArtView } from '@/features/share/export';
import { fonts, palette } from '@/theme/tokens';

const night = palette.dark.background;
const white = palette.light.onPrimary;
const soft = palette.light.surfaceMuted;
const cyan = palette.dark.primaryAccent;
const blue = palette.dark.primary;

/** What the student chose besides the photo and the style. */
export type PhotoLook = { stamp: number; ink: number; frame: number; stampAt: Point };

type PartProps = {
  data: ShareData;
  photo: Photo;
  framing: Framing;
  format: ShareFormat;
  unit: number;
  name: string | null;
  phrase: string;
  look: PhotoLook;
  onPhotoError?: () => void;
};

type PhotoArtProps = Omit<PartProps, 'unit' | 'name'> & {
  style: PhotoStyle;
  width: number;
  showName: boolean;
  showWatch: boolean;
  /** The native view the export takes the picture from. */
  ref?: Ref<ArtView>;
  /** The picture could not be drawn (SHARE-38). */
  onPhotoError?: () => void;
  /** What the screen reader can do on the preview: move and zoom the photo (SHARE-32). */
  actions?: Pick<ViewProps, 'accessibilityActions' | 'onAccessibilityAction'>;
};

/** The art over the photo of the student, `width` points wide. One element for the screen reader (SHARE-19). */
export function PhotoArt({ data: all, style, width, showName, showWatch, ref, actions, ...rest }: PhotoArtProps) {
  const data = { ...all, watch: showWatch ? all.watch : null };
  const unit = width / CANVAS_WIDTH;
  const name = showName ? firstName(data.studentName) : null;
  const Art = STYLES[style];
  const { format, phrase, look } = rest;

  return (
    <View
      ref={ref}
      testID={`photo-art-${style}-${format}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel={describePhotoArt(data, { style, format, name, phrase, stamp: look.stamp })}
      collapsable={false}
      {...actions}
      style={{ width, height: CANVAS_HEIGHT[format] * unit, overflow: 'hidden', backgroundColor: night }}>
      <Art data={{ ...data, trainingName: headline(data.trainingName) }} unit={unit} name={name} {...rest} />
    </View>
  );
}

type LayerProps = Pick<PartProps, 'photo' | 'framing' | 'format' | 'unit' | 'onPhotoError'> & { style: PhotoStyle };

function PhotoLayer({ photo, framing, style, format, unit: u, onPhotoError }: LayerProps) {
  const box = photoBox(style, format);
  const at = coverPhoto(photo, box, framing);
  return (
    <View
      testID="art-photo-box"
      style={{
        position: 'absolute',
        overflow: 'hidden',
        left: box.left * u,
        top: box.top * u,
        width: box.width * u,
        height: box.height * u,
        borderRadius: style === 'frame' ? 16 * u : 0,
      }}>
      <Image
        testID="art-photo"
        source={{ uri: photo.uri }}
        fadeDuration={0}
        onError={onPhotoError}
        style={{ position: 'absolute', left: at.left * u, top: at.top * u, width: at.width * u, height: at.height * u }}
      />
    </View>
  );
}

/** A fade of the night colour over the photo, so the words read on any picture. */
function Scrim({ top, height, from, to, unit: u }: { top: number; height: number; from: number; to: number; unit: number }) {
  const id = `scrim-${top}`;
  return (
    <Svg width={CANVAS_WIDTH * u} height={height * u} style={{ position: 'absolute', left: 0, top: top * u }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={night} stopOpacity={from} />
          <Stop offset="1" stopColor={night} stopOpacity={to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** A text of the art: the size and the line in canvas units. */
const type = (size: number, u: number, fontFamily: string, color: string, line = 1.3): TextStyle => ({
  color,
  fontFamily,
  fontSize: size * u,
  lineHeight: size * line * u,
});

function FooterArt({ data, format, unit: u, name, ...rest }: PartProps) {
  const story = format === 'story';
  const H = CANVAS_HEIGHT[format];
  const lines = photoLines(data);
  const zone = data.watch ? watchStats(data.watch).find((stat) => stat.key === 'zone') : undefined;
  return (
    <>
      <PhotoLayer {...rest} style="footer" format={format} unit={u} />
      <Scrim top={0} height={story ? 150 : 90} from={0.7} to={0} unit={u} />
      <Scrim top={H * (story ? 0.48 : 0.3)} height={H * (story ? 0.52 : 0.7)} from={0} to={0.95} unit={u} />
      <View testID="art-top" style={[styles.block, { left: 24 * u, top: (story ? 62 : 18) * u }]}>
        <ArtLogo on="dark" width={(story ? 118 : 100) * u} />
      </View>
      <View testID="art-bottom" style={[styles.block, { left: 24 * u, right: 24 * u, bottom: (story ? 72 : 14) * u, gap: (story ? 6 : 3) * u }]}>
        <View style={[styles.row, { gap: 8 * u }]}>
          <SpeedBars width={26 * u} color={cyan} />
          <ArtText style={[type(11, u, fonts.textSemibold, cyan), { letterSpacing: 1.5 * u }]}>TREINO CONCLUÍDO</ArtText>
        </View>
        <ArtText style={type(story ? 32 : 26, u, fonts.display, white, 1.12)}>{data.trainingName}</ArtText>
        {data.activities ? <ArtText style={type(13, u, fonts.textMedium, white)}>{lines.done}</ArtText> : null}
        <View style={styles.row}>
          {footerNumbers(data).map((stat) => (
            <View key={stat.key} style={styles.fill}>
              <ArtText style={type(story ? 30 : 24, u, fonts.display, white, 1.15)}>{stat.value}</ArtText>
              <ArtText style={type(11, u, fonts.textMedium, soft)}>{stat.label}</ArtText>
            </View>
          ))}
        </View>
        <View style={[styles.row, styles.between, { gap: 8 * u }]}>
          <ArtText style={[type(12, u, fonts.textMedium, soft), styles.shrink]}>
            {[name, shortShareDate(data.date)].filter(Boolean).join(' · ')}
          </ArtText>
          {zone && data.watch?.zone != null ? (
            <ArtText style={type(12, u, fonts.textSemibold, palette.dark[`zone${data.watch.zone}` as 'zone3'])}>{`${zone.value} · ${zone.label}`}</ArtText>
          ) : null}
        </View>
      </View>
    </>
  );
}

function StampArt({ data, format, unit: u, name, look, ...rest }: PartProps) {
  const story = format === 'story';
  const H = CANVAS_HEIGHT[format];
  const scrim = story ? 170 : 100;
  return (
    <>
      <PhotoLayer {...rest} style="stamp" format={format} unit={u} />
      <Scrim top={H - scrim} height={scrim} from={0} to={0.75} unit={u} />
      <View
        testID="art-bottom"
        style={[styles.row, styles.between, styles.block, { left: 24 * u, right: 24 * u, bottom: (story ? 72 : 14) * u, gap: 8 * u }]}>
        <ArtLogo on="dark" width={108 * u} />
        {name ? <ArtText style={[type(13, u, fonts.textSemibold, white), styles.shrink]}>{name}</ArtText> : null}
      </View>
      <Stamp words={STAMPS[look.stamp]} ring={stampRing(data)} ink={INKS[look.ink].color} format={format} at={look.stampAt} unit={u} />
    </>
  );
}

function CoverArt({ data, format, unit: u, name, phrase, ...rest }: PartProps) {
  const story = format === 'story';
  const H = CANVAS_HEIGHT[format];
  const masthead = story ? 260 : 180;
  const lines = photoLines(data);
  const second = lines.watch ?? lines.extra;
  return (
    <>
      <PhotoLayer {...rest} style="cover" format={format} unit={u} />
      <Scrim top={0} height={story ? 210 : 130} from={0.85} to={0} unit={u} />
      <Scrim top={H * (story ? 0.45 : 0.3)} height={H * (story ? 0.55 : 0.7)} from={0} to={0.92} unit={u} />
      <View testID="art-top" style={[styles.block, styles.center, { left: 24 * u, right: 24 * u, top: (story ? 62 : 14) * u, gap: 6 * u }]}>
        <ArtLogo on="dark" width={masthead * u} />
        <View style={[styles.row, styles.between, styles.stretch, { borderTopWidth: u, borderColor: soft, paddingTop: 4 * u }]}>
          <ArtText style={[type(10, u, fonts.textSemibold, white), { letterSpacing: 1.5 * u }]}>{`EDIÇÃO DE ${weekdayName(data.date)}`}</ArtText>
          <ArtText style={[type(10, u, fonts.textSemibold, white), { letterSpacing: 1.5 * u }]}>{shortShareDate(data.date)}</ArtText>
        </View>
      </View>
      <View testID="art-bottom" style={[styles.block, { left: 24 * u, right: 24 * u, bottom: (story ? 72 : 14) * u, gap: (story ? 5 : 2) * u }]}>
        <View style={{ width: 56 * u, height: 6 * u, backgroundColor: blue }} />
        <ArtText style={type(story ? 38 : 26, u, fonts.display, white, 1.08)}>{phrase}</ArtText>
        <ArtText style={type(story ? 17 : 15, u, fonts.display, cyan)}>{data.trainingName.toUpperCase()}</ArtText>
        {lines.done ? <ArtText style={type(12, u, fonts.textSemibold, white)}>{lines.done.toUpperCase()}</ArtText> : null}
        {second ? <ArtText style={type(12, u, fonts.textSemibold, soft)}>{second.toUpperCase()}</ArtText> : null}
        {name ? (
          <ArtText style={[type(11, u, fonts.textSemibold, cyan), { letterSpacing: 2 * u }]}>{`ESTRELANDO ${name.toUpperCase()}`}</ArtText>
        ) : null}
      </View>
    </>
  );
}

function FrameArt({ data, format, unit: u, name, phrase, look, ...rest }: PartProps) {
  const story = format === 'story';
  const box = photoBox('frame', format);
  const { ground, ink, muted, logo } = FRAMES[look.frame];
  const lines = photoLines(data);
  const size = story ? 12 : 11;
  const small = type(size, u, fonts.textMedium, muted);
  // The blue of the wordmark disappears on the blue ground, so there it sits on a night label.
  const brand = (width: number) =>
    look.frame === 0 ? (
      <View testID="art-brand-label" style={{ backgroundColor: night, borderRadius: 8 * u, paddingHorizontal: 8 * u, paddingVertical: 3 * u }}>
        <ArtLogo on="dark" width={width * u} />
      </View>
    ) : (
      <ArtLogo on={logo} width={width * u} />
    );
  const who = name ? <ArtText style={[type(13, u, fonts.textSemibold, ink), styles.shrink]}>{name}</ArtText> : null;
  return (
    <View testID="art-ground" style={[StyleSheet.absoluteFill, { backgroundColor: ground }]}>
      <PhotoLayer {...rest} style="frame" format={format} unit={u} />
      {story ? (
        <View testID="art-top" style={[styles.row, styles.between, styles.block, { left: box.left * u, right: box.left * u, top: 60 * u }]}>
          {brand(104)}
          <ArtText style={[type(11, u, fonts.textSemibold, muted), { letterSpacing: 1.5 * u }]}>{shortShareDate(data.date)}</ArtText>
        </View>
      ) : null}
      <View style={[styles.block, { left: box.left * u, right: box.left * u, top: (box.top + box.height + 8) * u }]}>
        <ArtText style={type(story ? 20 : 16, u, fonts.display, ink, 1.15)}>{phrase}</ArtText>
        <ArtText style={small}>{story ? data.trainingName : `${data.trainingName} · ${shortShareDate(data.date)}`}</ArtText>
        {lines.done ? <ArtText style={small}>{lines.done}</ArtText> : null}
        {lines.watch ? <ArtText style={small}>{lines.watch}</ArtText> : null}
      </View>
      <View
        testID="art-bottom"
        style={[styles.row, styles.between, styles.block, { left: box.left * u, right: box.left * u, bottom: (story ? 72 : 10) * u, gap: 8 * u }]}>
        {story ? <View /> : brand(78)}
        {who}
      </View>
    </View>
  );
}

const STYLES = { footer: FooterArt, stamp: StampArt, cover: CoverArt, frame: FrameArt };

const styles = StyleSheet.create({
  block: { position: 'absolute' },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { justifyContent: 'space-between' },
  center: { alignItems: 'center' },
  stretch: { alignSelf: 'stretch' },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
});
