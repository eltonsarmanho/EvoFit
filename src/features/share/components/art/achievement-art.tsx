import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Polygon, Polyline } from 'react-native-svg';

import { ArtLogo, ArtText, WatchPanel } from '@/features/share/components/art/parts';
import type { ArtProps } from '@/features/share/components/art/share-art';
import { highlight, longShareDate, subtitle, type ShareData } from '@/features/share/domain/share-data';
import { fonts, palette } from '@/theme/tokens';

const blue = palette.light.primary;
const white = palette.light.onPrimary;
const night = palette.dark.background;
const cyan = palette.dark.primaryAccent;

/** The one number inside the ring: all exercises of all. A free workout has none and shows a check. */
function ringText(data: ShareData): { value: string; label: string } | null {
  if (data.activities) return null;
  const count = data.exerciseCount;
  return { value: `${count}/${count}`, label: count === 1 ? 'exercício' : 'exercícios' };
}

/** A closed ring: the workout is complete. It stands for the progress ring of the design system. */
function Ring({ data, size, u }: { data: ShareData; size: number; u: number }) {
  const text = ringText(data);
  return (
    <View style={[styles.center, { width: size * u, height: size * u }]}>
      <Svg width={size * u} height={size * u} viewBox="0 0 100 100" style={styles.over}>
        <Circle cx={50} cy={50} r={45} stroke={white} strokeOpacity={0.18} strokeWidth={8} fill="none" />
        <Circle cx={50} cy={50} r={45} stroke={cyan} strokeWidth={5} fill="none" />
        {text ? null : <Polyline points="32,51 45,64 70,38" stroke={white} strokeWidth={7} fill="none" />}
      </Svg>
      {text ? (
        <>
          <ArtText style={{ color: white, fontFamily: fonts.display, fontSize: size * 0.23 * u, lineHeight: size * 0.28 * u }}>
            {text.value}
          </ArtText>
          <ArtText style={{ color: white, fontFamily: fonts.textMedium, fontSize: Math.max(11, size * 0.075) * u }}>
            {text.label}
          </ArtText>
        </>
      ) : null}
    </View>
  );
}

/** Model B: brand blue, a short phrase and a closed ring. */
export function AchievementArt({ data, format, unit: u, name, phrase }: ArtProps) {
  const story = format === 'story';
  const top = highlight(data);
  const activities = data.activities ? subtitle(data) : null;
  const long = data.trainingName.length > 24;
  const watch = data.watch;

  const pill = top ? (
    <View style={{ backgroundColor: night, borderRadius: 999, paddingHorizontal: 16 * u, paddingVertical: 8 * u }}>
      <ArtText style={{ color: white, fontFamily: fonts.textSemibold, fontSize: (story ? 13 : 12) * u }}>
        {`${top.value} ${top.label}`}
      </ArtText>
    </View>
  ) : null;

  const training = (
    <View style={{ gap: 4 * u }}>
      <ArtText
        style={{
          color: white,
          fontFamily: fonts.display,
          fontSize: (story ? (long ? 18 : 22) : long ? 14 : 18) * u,
          textAlign: story ? 'center' : 'left',
        }}>
        {data.trainingName}
      </ArtText>
      {activities ? (
        <ArtText style={{ color: white, fontFamily: fonts.textMedium, fontSize: (story ? 14 : 11) * u, textAlign: story ? 'center' : 'left' }}>
          {activities}
        </ArtText>
      ) : null}
      <ArtText style={{ color: white, fontFamily: fonts.text, fontSize: (story ? 13 : 11) * u, textAlign: story ? 'center' : 'left' }}>
        {longShareDate(data.date)}
      </ArtText>
    </View>
  );

  const brand = (height: number) => (
    <View style={{ height: height * u }}>
      <Svg width={360 * u} height={height * u} viewBox={`0 0 360 ${height}`} style={styles.over}>
        <Polygon points={`0,22 360,0 360,${height} 0,${height}`} fill={night} />
      </Svg>
      <View
        testID="art-bottom"
        style={[
          styles.brand,
          { paddingHorizontal: (story ? 28 : 24) * u, paddingTop: (story ? (watch ? 20 : 30) : 20) * u, paddingBottom: (story ? 72 : 0) * u },
        ]}>
        <ArtLogo on="dark" width={(story ? 128 : 100) * u} />
        {name ? (
          <ArtText style={{ color: white, fontFamily: fonts.textSemibold, fontSize: (story ? 15 : 12) * u, flexShrink: 1, textAlign: 'right' }}>
            {name}
          </ArtText>
        ) : null}
      </View>
    </View>
  );

  if (!story) {
    return (
      <View style={[styles.fill, { backgroundColor: blue }]}>
        <View style={[styles.fill, styles.body, { padding: (watch ? 16 : 24) * u, gap: 10 * u }]}>
          <View style={[styles.row, { gap: 16 * u }]}>
            <View style={[styles.fill, { gap: (watch ? 7 : 14) * u, alignItems: 'flex-start' }]}>
              <ArtText
                style={{
                  color: white,
                  fontFamily: fonts.display,
                  fontSize: (watch ? (long ? 19 : 23) : 30) * u,
                  lineHeight: (watch ? (long ? 23 : 27) : 34) * u,
                }}>
                {phrase}
              </ArtText>
              {training}
              {watch ? null : pill}
            </View>
            <Ring data={data} size={watch ? 96 : 124} u={u} />
          </View>
          {watch ? <WatchPanel watch={watch} unit={u} ground="dark" compact /> : null}
        </View>
        {brand(watch ? 66 : 78)}
      </View>
    );
  }

  const phraseSize = watch ? 28 : 36;

  return (
    <View style={[styles.fill, { backgroundColor: blue }]}>
      <View
        testID="art-top"
        style={[styles.fill, styles.center, { paddingTop: 58 * u, paddingHorizontal: 28 * u, gap: (watch ? 12 : 18) * u }]}>
        <Ring data={data} size={watch ? 112 : 144} u={u} />
        <ArtText
          style={{ color: white, fontFamily: fonts.display, fontSize: phraseSize * u, lineHeight: phraseSize * 1.15 * u, textAlign: 'center' }}>
          {phrase}
        </ArtText>
        {training}
        {pill}
        {watch ? <WatchPanel watch={watch} unit={u} ground="dark" compact={false} /> : null}
      </View>
      {brand(watch ? 128 : 156)}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute', top: 0, left: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  body: { justifyContent: 'center' },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
