import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { ArtLogo, ArtText, SpeedBars, WatchPanel } from '@/features/share/components/art/parts';
import type { ArtProps } from '@/features/share/components/art/share-art';
import { byNameLength, heroStat, longShareDate, stats, subtitle, type Stat } from '@/features/share/domain/share-data';
import { fonts, palette } from '@/theme/tokens';

const ground = palette.dark;
const blue = palette.light.primary;

/** Model A: dark ground, one huge number and the others in tiles. */
export function PerformanceArt({ data, format, unit: u, name }: ArtProps) {
  const story = format === 'story';
  const hero = heroStat(data);
  const others = stats(data);
  const tags = subtitle(data);
  const watch = data.watch;
  // The block of the watch and a long name take height, so the title and the big number give it up.
  const fit = (sizes: Parameters<typeof byNameLength>[1]) => byNameLength(data.trainingName, sizes);
  const titleSize = story
    ? watch
      ? fit([38, 26, 22, 18, 14])
      : fit([44, 30, 24, 19, 15])
    : watch
      ? fit([24, 18, 15, 13, 11])
      : fit([30, 22, 18, 15, 12]);
  const heroSize = watch ? fit([72, 56, 48, 40, 32]) : fit([112, 80, 64, 52, 40]);

  const header = <ArtLogo on="dark" width={(story ? 128 : 100) * u} />;

  const title = (
    <View style={{ gap: (story ? 8 : 4) * u }}>
      <View style={[styles.row, { gap: 10 * u }]}>
        <SpeedBars width={36 * u} color={ground.primaryAccent} />
        <ArtText style={{ color: ground.primaryAccent, fontFamily: fonts.textSemibold, fontSize: 12 * u, letterSpacing: 1.6 * u }}>
          TREINO CONCLUÍDO
        </ArtText>
      </View>
      <ArtText style={{ color: ground.text, fontFamily: fonts.display, fontSize: titleSize * u, lineHeight: titleSize * 1.12 * u }}>
        {data.trainingName}
      </ArtText>
      {tags ? (
        <ArtText style={{ color: ground.textMuted, fontFamily: fonts.textMedium, fontSize: (story ? 15 : 12) * u, lineHeight: (story ? 22 : 17) * u }}>
          {tags}
        </ArtText>
      ) : null}
      <ArtText style={{ color: ground.textMuted, fontFamily: fonts.text, fontSize: (story ? 13 : 11) * u }}>
        {longShareDate(data.date)}
      </ArtText>
    </View>
  );

  const footer = name ? (
    <ArtText style={{ color: ground.text, fontFamily: fonts.textSemibold, fontSize: (story ? 16 : 13) * u }}>{name}</ArtText>
  ) : null;

  if (!story) {
    const columns = hero ? [hero, ...others] : others;
    return (
      <View style={[styles.fill, { backgroundColor: ground.background }]}>
        <Corner u={u} height={360} />
        <View style={[styles.fill, styles.between, { padding: (watch ? 18 : 24) * u }]}>
          {watch ? (
            // The name moves up to leave the height to the watch.
            <View style={[styles.row, styles.between]}>
              {header}
              {footer}
            </View>
          ) : (
            header
          )}
          {title}
          <View style={{ gap: (watch ? 6 : 14) * u }}>
            <View style={[styles.columns, { gap: 6 * u }]}>
              {columns.slice(0, 4).map((stat) => (
                <Tile key={stat.key} stat={stat} u={u} compact />
              ))}
            </View>
            {watch ? <WatchPanel watch={watch} unit={u} ground="dark" compact /> : footer}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: ground.background }]}>
      <Corner u={u} height={640} />
      <View
        testID="art-page"
        style={[styles.fill, { paddingHorizontal: 28 * u, paddingTop: (watch ? 58 : 60) * u, paddingBottom: 72 * u }]}>
        {header}
        {/* Never less than this between the logo and the text, whatever the workout fills. */}
        <View style={[styles.spacer, { minHeight: (watch ? 16 : 26) * u }]} />
        {title}
        {hero ? (
          <View style={[styles.row, styles.baseline, { gap: 10 * u, marginTop: 8 * u }]}>
            <ArtText style={{ color: ground.text, fontFamily: fonts.display, fontSize: heroSize * u, lineHeight: heroSize * 1.1 * u }}>
              {hero.value}
            </ArtText>
            <ArtText style={{ color: ground.textMuted, fontFamily: fonts.textSemibold, fontSize: 18 * u, marginBottom: heroSize * 0.18 * u }}>
              {hero.label}
            </ArtText>
          </View>
        ) : (
          <View style={{ height: 24 * u }} />
        )}
        {others.length > 0 ? (
          <View style={[styles.columns, { gap: 8 * u }]}>
            {others.map((stat) => (
              <Tile key={stat.key} stat={stat} u={u} compact={watch !== null || others.length > 2} />
            ))}
          </View>
        ) : null}
        {watch ? (
          <View style={{ marginTop: 10 * u }}>
            <WatchPanel watch={watch} unit={u} ground="dark" compact={false} />
          </View>
        ) : null}
        <View style={{ marginTop: (watch ? 14 : 24) * u, minHeight: 20 * u }}>{footer}</View>
      </View>
    </View>
  );
}

function Tile({ stat, u, compact = false }: { stat: Stat; u: number; compact?: boolean }) {
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: compact ? 0 : '45%',
        backgroundColor: ground.surface,
        borderRadius: 14 * u,
        paddingVertical: (compact ? 9 : 10) * u,
        paddingHorizontal: (compact ? 8 : 14) * u,
      }}>
      <ArtText
        style={{
          color: stat.up ? ground.primaryAccent : ground.text,
          fontFamily: fonts.display,
          fontSize: (compact ? 22 : 30) * u,
          lineHeight: (compact ? 28 : 36) * u,
        }}>
        {stat.up ? `↑ ${stat.value}` : stat.value}
      </ArtText>
      <ArtText style={{ color: ground.textMuted, fontFamily: fonts.textMedium, fontSize: (compact ? 11 : 12) * u }}>
        {stat.label}
      </ArtText>
    </View>
  );
}

/** A straight cut of brand blue across the top corner. */
function Corner({ u, height }: { u: number; height: number }) {
  const [edge, cut, stripe] = height === 640 ? [262, 132, 154] : [276, 88, 104];
  return (
    <Svg width={360 * u} height={height * u} viewBox={`0 0 360 ${height}`} style={styles.decor}>
      <Polygon points={`${edge},0 360,0 360,${cut}`} fill={blue} />
      <Polygon points={`${edge - 26},0 ${edge - 12},0 360,${stripe - 8} 360,${stripe + 8}`} fill={blue} opacity={0.5} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  decor: { position: 'absolute', top: 0, left: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  columns: { flexDirection: 'row', alignItems: 'stretch' },
  baseline: { alignItems: 'flex-end' },
  between: { justifyContent: 'space-between' },
  spacer: { flex: 1 },
});
