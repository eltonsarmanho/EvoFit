import { useRef } from 'react';
import { View, type GestureResponderEvent } from 'react-native';

import { PhotoArt } from '@/features/share/components/art/photo/photo-art';
import { gestureStep, panPhoto, photoBox, STAMP_SIZE, zoomPhoto, type Photo, type Touch } from '@/features/share/domain/photo';
import { CANVAS_WIDTH, type ShareData, type ShareFormat } from '@/features/share/domain/share-data';
import type { StudentPhoto } from '@/features/share/use-student-photo';

/** How far one screen reader action moves the photo, in canvas units. */
const STEP = 24;
export const ZOOM_STEP = 0.25;

const MOVES = [
  { name: 'left', label: 'Mover a foto para a esquerda', dx: -STEP, dy: 0 },
  { name: 'right', label: 'Mover a foto para a direita', dx: STEP, dy: 0 },
  { name: 'up', label: 'Mover a foto para cima', dx: 0, dy: -STEP },
  { name: 'down', label: 'Mover a foto para baixo', dx: 0, dy: STEP },
];
const ZOOMS = [
  { name: 'closer', label: 'Aproximar', by: ZOOM_STEP },
  { name: 'farther', label: 'Afastar', by: -ZOOM_STEP },
];

type PhotoStageProps = {
  data: ShareData;
  student: StudentPhoto;
  photo: Photo;
  format: ShareFormat;
  width: number;
  showName: boolean;
  showWatch: boolean;
  phrase: string;
  /** True while a finger is on the art, so the screen does not scroll under it. */
  onTouch: (touching: boolean) => void;
  /** True while the picture is being made: neither the fingers nor the screen reader move it. */
  locked: boolean;
};

/** The preview with the photo, moved and zoomed by the fingers or by the screen reader (SHARE-31, SHARE-32). */
export function PhotoStage({ data, student, photo, format, width, showName, showWatch, phrase, onTouch, locked }: PhotoStageProps) {
  const { style, look, framing, setFraming, placeStamp } = student;
  const unit = width / CANVAS_WIDTH;
  const fingers = useRef<Touch[]>([]);
  const onStamp = useRef(false);

  const pan = (dx: number, dy: number) => setFraming((now) => panPhoto(photo, photoBox(style, format), now, dx, dy));

  const grab = ({ nativeEvent }: GestureResponderEvent) => {
    const { locationX, locationY } = nativeEvent;
    const reach = STAMP_SIZE[format] / 2;
    onStamp.current = style === 'stamp' && Math.hypot(locationX / unit - look.stampAt.x, locationY / unit - look.stampAt.y) <= reach;
    fingers.current = [];
    onTouch(true);
    // Android: the screen under the art may not take the finger to scroll.
    return true;
  };

  const move = ({ nativeEvent }: GestureResponderEvent) => {
    const now = nativeEvent.touches.map(({ pageX, pageY }) => ({ pageX, pageY }));
    const { dx, dy, scale } = gestureStep(fingers.current, now);
    fingers.current = now;
    if (scale !== 1) setFraming((current) => zoomPhoto(current, current.zoom * scale));
    if (dx === 0 && dy === 0) return;
    if (onStamp.current) placeStamp((at) => ({ x: at.x + dx / unit, y: at.y + dy / unit }));
    else pan(dx / unit, dy / unit);
  };

  const release = () => {
    fingers.current = [];
    onTouch(false);
  };

  return (
    <View
      testID="photo-stage"
      // The art under the fingers does not take the touch, so its position is measured from the stage.
      pointerEvents="box-only"
      onStartShouldSetResponder={() => !locked}
      onMoveShouldSetResponder={() => !locked}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grab}
      onResponderMove={move}
      onResponderRelease={release}
      onResponderTerminate={release}>
      <PhotoArt
        data={data}
        photo={photo}
        framing={framing}
        style={style}
        format={format}
        width={width}
        showName={showName}
        showWatch={showWatch}
        phrase={phrase}
        look={look}
        onPhotoError={student.fail}
        actions={{
          accessibilityActions: [...MOVES, ...ZOOMS].map(({ name, label }) => ({ name, label })),
          onAccessibilityAction: ({ nativeEvent }) => {
            if (locked) return;
            const step = MOVES.find((action) => action.name === nativeEvent.actionName);
            const zoom = ZOOMS.find((action) => action.name === nativeEvent.actionName);
            if (step) pan(step.dx, step.dy);
            if (zoom) setFraming((current) => zoomPhoto(current, current.zoom + zoom.by));
          },
        }}
      />
    </View>
  );
}
