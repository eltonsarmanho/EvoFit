import { CANVAS_HEIGHT, CANVAS_WIDTH, type ShareFormat } from '@/features/share/domain/share-data';

/** The picture of the student. It never leaves the device (SHARE-39). */
export type Photo = { uri: string; width: number; height: number };

export const PHOTO_STYLES = [
  { id: 'footer', label: 'Rodapé' },
  { id: 'stamp', label: 'Carimbo' },
  { id: 'cover', label: 'Capa' },
  { id: 'frame', label: 'Moldura' },
] as const;

export type PhotoStyle = (typeof PHOTO_STYLES)[number]['id'];

/** How the student placed the photo: the zoom and, from 0 to 1, which part of what does not fit is shown. */
export type Framing = { zoom: number; x: number; y: number };

export const FRAMING: Framing = { zoom: 1, x: 0.5, y: 0.5 };
export const MAX_ZOOM = 3;

export type Box = { left: number; top: number; width: number; height: number };

/** Where the photo goes, in canvas units: the whole art, except inside the Moldura. */
export function photoBox(style: PhotoStyle, format: ShareFormat): Box {
  if (style !== 'frame') return { left: 0, top: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT[format] };
  return format === 'story' ? { left: 20, top: 96, width: 320, height: 370 } : { left: 14, top: 14, width: 332, height: 224 };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The photo covering a box of `width` × `height`, never leaving a gap (SHARE-31). */
export function coverPhoto(photo: Photo, { width, height }: Pick<Box, 'width' | 'height'>, { zoom, x, y }: Framing): Box {
  const scale = Math.max(width / photo.width, height / photo.height) * zoom;
  const size = { width: photo.width * scale, height: photo.height * scale };
  return { ...size, left: 0 - (size.width - width) * x, top: 0 - (size.height - height) * y };
}

/** Moves the photo with the finger: `dx` and `dy` in the units of the box. */
export function panPhoto(photo: Photo, box: Box, framing: Framing, dx: number, dy: number): Framing {
  const size = coverPhoto(photo, box, framing);
  const move = (at: number, delta: number, spare: number) => (spare > 0.5 ? clamp(at - delta / spare, 0, 1) : at);
  return { ...framing, x: move(framing.x, dx, size.width - box.width), y: move(framing.y, dy, size.height - box.height) };
}

export function zoomPhoto(framing: Framing, zoom: number): Framing {
  return { ...framing, zoom: clamp(zoom, 1, MAX_ZOOM) };
}
