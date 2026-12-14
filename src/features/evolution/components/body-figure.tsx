import Svg, { ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import {
  bodyPaths,
  muscleShapes,
  VIEW,
  waterLevel,
  type FigureShape,
} from '@/features/evolution/domain/figure';
import { useTheme } from '@/theme/use-theme';

export type FigureView = 'fat' | 'muscle' | 'water';

type BodyFigureProps = {
  view: FigureView;
  shape: FigureShape;
  bodyFat: number | null;
  /** 1 at the middle of the usual band of skeletal muscle. */
  muscleSize: number;
  visceralFat: number | null;
  water: number | null;
  /** What the drawing shows, for the screen reader. */
  accessibilityLabel: string;
  height?: number;
};

/** The whole outline in one color; with `stroke`, an edge around it too. */
function Silhouette({ paths, fill, stroke }: { paths: ReturnType<typeof bodyPaths>; fill: string; stroke?: string }) {
  return (
    <G fill={fill} stroke={stroke} strokeWidth={stroke ? 4 : 0}>
      <Ellipse {...paths.head} />
      <Path d={paths.body} />
    </G>
  );
}

/** A body drawn from the measurement, in one of three views. Every number it stands for is written next to it. */
export function BodyFigure({
  view,
  shape,
  bodyFat,
  muscleSize,
  visceralFat,
  water,
  accessibilityLabel,
  height = 300,
}: BodyFigureProps) {
  const { colors } = useTheme();
  const paths = bodyPaths(shape);
  // The fat layer is as thick as the body fat: nothing to see without the value.
  const layer = view === 'fat' && bodyFat !== null ? Math.min(9, Math.max(1.5, bodyFat * 0.2)) : 0;

  return (
    <Svg
      width={(height * VIEW.width) / VIEW.height}
      height={height}
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}>
      {/* The pale body needs an edge that reads (3:1). Drawn twice so no line crosses where head and neck meet. */}
      {layer > 0 ? null : <Silhouette paths={paths} fill={colors.borderStrong} stroke={colors.borderStrong} />}
      <Silhouette paths={paths} fill={layer > 0 ? colors.zone3 : colors.surfaceMuted} />
      {layer > 0 ? <Silhouette paths={bodyPaths(shape, layer)} fill={colors.surfaceMuted} /> : null}

      {view === 'fat' && visceralFat !== null ? (
        <Ellipse
          testID="visceral"
          {...paths.belly}
          rx={7 + Math.min(visceralFat, 30) * 0.9}
          ry={8 + Math.min(visceralFat, 30) * 0.9}
          fill={colors.zone4}
        />
      ) : null}

      {view === 'muscle' ? (
        <G fill={colors.link}>
          {muscleShapes(shape, muscleSize).map((d) => (
            <Path key={d} d={d} />
          ))}
        </G>
      ) : null}

      {view === 'water' && water !== null ? (
        <>
          <Defs>
            <ClipPath id="body">
              <Ellipse {...paths.head} />
              <Path d={paths.body} />
            </ClipPath>
          </Defs>
          <Rect
            testID="water"
            x={0}
            y={waterLevel(water)}
            width={VIEW.width}
            height={VIEW.height - waterLevel(water)}
            fill={colors.zone1}
            clipPath="url(#body)"
          />
        </>
      ) : null}
    </Svg>
  );
}
