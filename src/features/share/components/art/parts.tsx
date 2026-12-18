import { Image, StyleSheet, Text, View, type TextProps } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { watchStats, type WatchData } from '@/features/share/domain/share-data';
import { fonts, palette } from '@/theme/tokens';

/**
 * Text inside the art. The art is a picture of a fixed size: it must not grow with the system font, or the export
 * would change from phone to phone. The screen reader gets `describeArt` instead (SHARE-19).
 */
export function ArtText(props: TextProps) {
  return <Text allowFontScaling={false} {...props} />;
}

const WORDMARK = {
  dark: require('@/../assets/brand/evofit-logo-dark.png'),
  light: require('@/../assets/brand/evofit-logo-light.png'),
};

/** The official wordmark, `on` a dark or a light ground (design system, section 4). The file is 600 × 128. */
export function ArtLogo({ on, width }: { on: 'dark' | 'light'; width: number }) {
  // The React Native image: its bitmaps can be drawn into the exported picture, and no fade is half way through.
  return (
    <Image
      testID={`art-logo-${on}`}
      source={WORDMARK[on]}
      style={{ width, height: (width * 128) / 600 }}
      resizeMode="contain"
      fadeDuration={0}
    />
  );
}

/** Three slanted bars, the speed lines of the "E" of the logo. */
export function SpeedBars({ width, color }: { width: number; color: string }) {
  return (
    <Svg width={width} height={(width * 24) / 72} viewBox="0 0 72 24">
      <Polygon points="6,0 72,0 70,5 4,5" fill={color} />
      <Polygon points="3,9.5 54,9.5 52,14.5 1,14.5" fill={color} />
      <Polygon points="2,19 38,19 36,24 0,24" fill={color} />
    </Svg>
  );
}

type WatchPanelProps = {
  watch: WatchData;
  unit: number;
  ground: 'dark' | 'light';
  /** The square format: less padding and smaller numbers. */
  compact: boolean;
};

const ZONES = [1, 2, 3, 4, 5] as const;

/** Time, calories and zone, the same block on the three models. The zone is written, never only coloured. */
export function WatchPanel({ watch, unit: u, ground, compact }: WatchPanelProps) {
  const colors = palette[ground];
  const gap = (compact ? 4 : 10) * u;
  const caption = { color: colors.textMuted, fontFamily: fonts.textMedium, fontSize: (compact ? 10 : 11) * u };
  const value = (compact ? 21 : 28) * u;

  return (
    <View
      style={{
        alignSelf: 'stretch',
        gap,
        backgroundColor: ground === 'dark' ? colors.surface : colors.surfaceMuted,
        borderRadius: 14 * u,
        paddingVertical: (compact ? 8 : 14) * u,
        paddingHorizontal: (compact ? 12 : 16) * u,
      }}>
      <View style={panel.row}>
        {watchStats(watch).map((stat) => (
          <View key={stat.key} style={panel.cell}>
            <ArtText style={{ color: colors.text, fontFamily: fonts.display, fontSize: value, lineHeight: value * 1.2 }}>
              {stat.value}
            </ArtText>
            <ArtText style={caption}>{stat.label}</ArtText>
          </View>
        ))}
      </View>
      {watch.zone != null ? (
        // A five step scale under the words: the written zone is what carries the meaning.
        <View style={[panel.row, { gap: 3 * u }]}>
          {ZONES.map((zone) => (
            <View
              key={zone}
              style={{
                flex: 1,
                height: (compact ? 5 : 7) * u,
                borderRadius: 4 * u,
                backgroundColor: zone === watch.zone ? colors[`zone${zone}`] : colors.border,
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const panel = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1 },
});
