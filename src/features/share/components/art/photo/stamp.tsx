import { View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Rect, Text, TextPath } from 'react-native-svg';

import { ArtText } from '@/features/share/components/art/parts';
import { STAMP_SIZE, type Point } from '@/features/share/domain/photo';
import type { ShareFormat } from '@/features/share/domain/share-data';
import { fonts, palette } from '@/theme/tokens';

const night = palette.dark.background;

// Small gaps along the two rings, so the ink looks worn. Fixed, so every export is the same picture.
const WEAR = Array.from({ length: 34 }, (_, index) => {
  const angle = (index * 137.5 * Math.PI) / 180;
  const radius = index % 3 === 0 ? 36 : 49;
  return { x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle), r: 0.6 + (index % 4) * 0.3 };
});

type StampProps = {
  words: readonly [string, string];
  ring: { top: string; bottom: string };
  ink: string;
  format: ShareFormat;
  at: Point;
  unit: number;
};

/** A rubber stamp, centred on `at`: two rings, the date and the numbers around them and the words across. */
export function Stamp({ words, ring, ink, format, at, unit: u }: StampProps) {
  const size = STAMP_SIZE[format];
  const word = { color: ink, fontFamily: fonts.display, fontSize: size * 0.17 * u, lineHeight: size * 0.19 * u };

  return (
    <View
      testID="art-stamp"
      style={{ position: 'absolute', left: (at.x - size / 2) * u, top: (at.y - size / 2) * u, width: size * u, height: size * u }}>
      <Svg width={size * u} height={size * u} viewBox="0 0 100 100">
        <Defs>
          {/* Upright on both halves: the top one runs clockwise, the bottom one the other way. */}
          <Path id="ring-top" d="M 9.5 50 A 40.5 40.5 0 0 1 90.5 50" />
          <Path id="ring-bottom" d="M 5.5 50 A 44.5 44.5 0 0 0 94.5 50" />
        </Defs>
        <Circle cx={50} cy={50} r={48} fill={night} fillOpacity={0.4} />
        <G rotation={-11.5} origin="50, 50">
          <Circle cx={50} cy={50} r={49} stroke={ink} strokeWidth={2.4} fill="none" />
          <Circle cx={50} cy={50} r={36} stroke={ink} strokeWidth={0.9} fill="none" />
          <Text fill={ink} fontFamily={fonts.textSemibold} fontSize={6} textAnchor="middle">
            <TextPath href="#ring-top" startOffset="50%">
              {ring.top}
            </TextPath>
          </Text>
          <Text fill={ink} fontFamily={fonts.textSemibold} fontSize={6} textAnchor="middle">
            <TextPath href="#ring-bottom" startOffset="50%">
              {ring.bottom}
            </TextPath>
          </Text>
          {WEAR.map((gap, index) => (
            <Circle key={index} cx={gap.x} cy={gap.y} r={gap.r} fill={night} fillOpacity={0.7} />
          ))}
          <Rect x={1} y={31} width={98} height={38} fill={night} fillOpacity={0.6} />
          <Rect x={1} y={31} width={98} height={1.8} fill={ink} />
          <Rect x={1} y={67.2} width={98} height={1.8} fill={ink} />
        </G>
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-11.5deg' }] }}>
        <ArtText style={word}>{words[0]}</ArtText>
        <ArtText style={word}>{words[1]}</ArtText>
      </View>
    </View>
  );
}
