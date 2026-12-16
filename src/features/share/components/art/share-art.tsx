import { View } from 'react-native';

import { AchievementArt } from '@/features/share/components/art/achievement-art';
import { MinimalArt } from '@/features/share/components/art/minimal-art';
import { PerformanceArt } from '@/features/share/components/art/performance-art';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  describeArt,
  firstName,
  type ShareData,
  type ShareFormat,
  type ShareModel,
} from '@/features/share/domain/share-data';

export type ArtProps = {
  data: ShareData;
  format: ShareFormat;
  /** Points per canvas unit: every size of the art is multiplied by it, so any width draws the same picture. */
  unit: number;
  /** First name only, null when hidden or unknown. */
  name: string | null;
  phrase: string;
};

const MODELS = { performance: PerformanceArt, achievement: AchievementArt, minimal: MinimalArt };

type ShareArtProps = {
  data: ShareData;
  model: ShareModel;
  format: ShareFormat;
  width: number;
  showName: boolean;
  showWatch: boolean;
  phrase: string;
};

/** The picture itself, `width` points wide. One element for the screen reader (SHARE-19). */
export function ShareArt({ data: all, model, format, width, showName, showWatch, phrase }: ShareArtProps) {
  const data = showWatch ? all : { ...all, watch: null };
  const unit = width / CANVAS_WIDTH;
  const name = showName ? firstName(data.studentName) : null;
  const Art = MODELS[model];

  return (
    <View
      testID={`share-art-${model}-${format}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeArt(data, name)}
      // Kept on Android so the capture of the definitive version finds a native view.
      collapsable={false}
      style={{ width, height: CANVAS_HEIGHT[format] * unit, overflow: 'hidden' }}>
      <Art data={data} format={format} unit={unit} name={name} phrase={phrase} />
    </View>
  );
}
