import { StyleSheet, View } from 'react-native';

import { ArtLogo, ArtText, WatchPanel } from '@/features/share/components/art/parts';
import type { ArtProps } from '@/features/share/components/art/share-art';
import { byNameLength, longShareDate, minimalNumbers, subtitle } from '@/features/share/domain/share-data';
import { fonts, palette } from '@/theme/tokens';

const ink = palette.light;

/** Model C: white, much room, the name of the training and at most three numbers. */
export function MinimalArt({ data, format, unit: u, name }: ArtProps) {
  const story = format === 'story';
  const numbers = minimalNumbers(data);
  const activities = data.activities ? subtitle(data) : null;
  const watch = data.watch;
  const fit = (sizes: Parameters<typeof byNameLength>[1]) => byNameLength(data.trainingName, sizes);
  const titleSize = story ? fit([38, 28, 23, 19, 16]) : watch ? fit([24, 18, 16, 14, 12]) : fit([30, 22, 19, 16, 13]);

  return (
    <View
      testID="art-page"
      style={[
        styles.fill,
        styles.page,
        {
          backgroundColor: ink.background,
          paddingHorizontal: 28 * u,
          paddingTop: (story ? 68 : watch ? 16 : 26) * u,
          paddingBottom: (story ? 74 : watch ? 14 : 24) * u,
        },
      ]}>
      <ArtLogo on="light" width={(story ? 132 : 104) * u} />

      <View style={[styles.middle, { gap: (story ? 16 : watch ? 5 : 8) * u }]}>
        <View style={{ width: 40 * u, height: 3 * u, backgroundColor: ink.primaryAccent }} />
        <ArtText
          style={{
            color: ink.text,
            fontFamily: fonts.display,
            fontSize: titleSize * u,
            lineHeight: titleSize * 1.16 * u,
            textAlign: 'center',
          }}>
          {data.trainingName}
        </ArtText>
        {activities ? (
          <ArtText style={{ color: ink.text, fontFamily: fonts.textMedium, fontSize: (story ? 15 : 12) * u, textAlign: 'center' }}>
            {activities}
          </ArtText>
        ) : null}
        <ArtText style={{ color: ink.textMuted, fontFamily: fonts.text, fontSize: (story ? 14 : 12) * u }}>
          {longShareDate(data.date)}
        </ArtText>
      </View>

      {numbers.length > 0 ? (
        <View
          style={[
            styles.numbers,
            { borderColor: ink.border, borderTopWidth: u, borderBottomWidth: u, paddingVertical: (story ? 18 : watch ? 4 : 10) * u },
          ]}>
          {numbers.map((stat, index) => (
            <View key={stat.key} style={[styles.number, index > 0 && { borderLeftWidth: u, borderColor: ink.border }]}>
              <ArtText style={{ color: ink.text, fontFamily: fonts.display, fontSize: (story ? 30 : watch ? 19 : 24) * u }}>
                {stat.value}
              </ArtText>
              <ArtText style={{ color: ink.textMuted, fontFamily: fonts.textMedium, fontSize: (watch && !story ? 10 : 11) * u, textAlign: 'center' }}>
                {stat.label}
              </ArtText>
            </View>
          ))}
        </View>
      ) : null}

      {watch ? <WatchPanel watch={watch} unit={u} ground="light" compact={!story} /> : null}

      <ArtText style={{ color: ink.textMuted, fontFamily: fonts.textSemibold, fontSize: (story ? 13 : 12) * u, minHeight: 18 * u }}>
        {name ?? ''}
      </ArtText>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { alignItems: 'center', justifyContent: 'space-between' },
  middle: { alignItems: 'center' },
  numbers: { flexDirection: 'row', alignSelf: 'stretch' },
  number: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
});
