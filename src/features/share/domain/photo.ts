import { monthName } from '@/features/diary/domain/calendar';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  headline,
  heroStat,
  highlight,
  longShareDate,
  stats,
  watchStats,
  type ShareData,
  type ShareFormat,
  type Stat,
} from '@/features/share/domain/share-data';
import { palette } from '@/theme/tokens';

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
  return format === 'story' ? { left: 20, top: 96, width: 320, height: 356 } : { left: 14, top: 14, width: 332, height: 208 };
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

/** What the Carimbo says, in two lines. */
export const STAMPS = [
  ['TREINO', 'PAGO'],
  ['TÁ', 'PAGO'],
  ['SEM', 'DESCULPA'],
  ['DIA', 'VENCIDO'],
] as const;

export const INKS = [
  { label: 'Branco', color: palette.light.onPrimary },
  { label: 'Azul', color: palette.dark.primary },
  { label: 'Ciano', color: palette.dark.primaryAccent },
] as const;

export const FRAMES = [
  { label: 'Azul', ground: palette.light.primary, ink: palette.light.onPrimary, muted: palette.light.surfaceMuted, logo: 'dark' },
  { label: 'Escura', ground: palette.dark.background, ink: palette.dark.text, muted: palette.dark.textMuted, logo: 'dark' },
  { label: 'Clara', ground: palette.light.background, ink: palette.light.text, muted: palette.light.textMuted, logo: 'light' },
] as const;

export type Point = { x: number; y: number };

export const STAMP_SIZE: Record<ShareFormat, number> = { story: 164, feed: 140 };

// Where the centre of the stamp may be: inside the art, clear of the covered bands of a story and of the logo.
const STAMP_AREA: Record<ShareFormat, { left: number; right: number; top: number; bottom: number }> = {
  story: { left: 86, right: 274, top: 140, bottom: 456 },
  feed: { left: 74, right: 286, top: 74, bottom: 244 },
};

export function clampStamp(format: ShareFormat, { x, y }: Point): Point {
  const area = STAMP_AREA[format];
  return { x: clamp(x, area.left, area.right), y: clamp(y, area.top, area.bottom) };
}

/** The corners "Mudar de lugar" goes through, the first one being where the stamp starts (SHARE-33). */
export function stampSpots(format: ShareFormat): Point[] {
  const { left, right, top, bottom } = STAMP_AREA[format];
  const low = bottom - 8;
  return [
    { x: right - 22, y: low },
    { x: left + 22, y: low },
    { x: left + 22, y: top + 10 },
    { x: right - 22, y: top + 10 },
  ];
}

export function weekdayName(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return ['DOMINGO', 'SEGUNDA-FEIRA', 'TERÇA-FEIRA', 'QUARTA-FEIRA', 'QUINTA-FEIRA', 'SEXTA-FEIRA', 'SÁBADO'][new Date(year, month - 1, day).getDay()];
}

/** `2026-12-16` is "16 DEZ 2026". */
export function shortShareDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${monthName(month).slice(0, 3).toUpperCase()} ${year}`;
}

const words = (stat: Stat) => `${stat.value} ${stat.label}`;
const counts = (data: ShareData): Stat[] => [heroStat(data), stats(data).find((stat) => stat.key === 'sets') ?? null].filter((s) => s !== null);
const measured = (data: ShareData): Stat[] => (data.watch ? watchStats(data.watch) : []);

/** The numbers of the Rodapé: with the watch, its time and calories take the place of the loads and the week. */
export function footerNumbers(data: ShareData): Stat[] {
  if (data.watch) return [...counts(data), ...measured(data).filter((stat) => stat.key !== 'zone')];
  const hero = heroStat(data);
  return [...(hero ? [hero] : []), ...stats(data)].slice(0, 3);
}

/** The lines of the Capa and the Moldura: what was done, then what the watch measured. */
export function photoLines(data: ShareData): { done: string | null; watch: string | null; extra: string | null } {
  const join = (list: Stat[]) => list.map(words).join(' · ') || null;
  const top = highlight(data);
  return {
    done: data.activities ? data.activities.slice(0, 3).join(' · ') + (data.activities.length > 3 ? ` +${data.activities.length - 3}` : '') : join(counts(data)),
    watch: join(measured(data)),
    extra: data.watch || !top ? null : words(top),
  };
}

/** What runs around the stamp: the brand and the date, then the exercises and the calories or the sets. */
export function stampRing(data: ShareData): { top: string; bottom: string } {
  const hero = heroStat(data);
  const calories = measured(data).find((stat) => stat.key === 'calories');
  const second = calories ?? stats(data).find((stat) => stat.key === 'sets');
  const list = [hero, second].filter((stat) => stat != null).map(words);
  return { top: `EVOFIT • ${shortShareDate(data.date)}`, bottom: (list.join(' • ') || data.trainingName).toUpperCase() };
}

type Described = { style: PhotoStyle; format: ShareFormat; name: string | null; phrase: string; stamp: number };

/** The text alternative of the art with the photo: what the style draws, and nothing the student hid (SHARE-19). */
export function describePhotoArt(data: ShareData, { style, name, phrase, stamp }: Described): string {
  const lines = photoLines(data);
  const ring = stampRing(data);
  const title = headline(data.trainingName);
  const drawn = {
    footer: [
      title,
      longShareDate(data.date),
      data.activities ? lines.done : null,
      ...footerNumbers(data).map(words),
      ...measured(data).filter((stat) => stat.key === 'zone').map(words),
    ],
    stamp: [STAMPS[stamp].join(' '), longShareDate(data.date), ring.bottom.toLowerCase().replace(/ • /g, ', ')],
    cover: [phrase.replace(/\.$/, ''), title, longShareDate(data.date), lines.done, lines.watch ?? lines.extra],
    frame: [phrase.replace(/\.$/, ''), title, longShareDate(data.date), lines.done, lines.watch],
  }[style];
  const label = PHOTO_STYLES.find((option) => option.id === style)!.label;
  return ['Sua foto com a arte do treino concluído da EvoFit', `estilo ${label}`, ...drawn, name].filter(Boolean).join(', ');
}

export type Touch = { pageX: number; pageY: number };

const middle = (touches: Touch[]) => ({
  x: touches.reduce((sum, touch) => sum + touch.pageX, 0) / touches.length,
  y: touches.reduce((sum, touch) => sum + touch.pageY, 0) / touches.length,
});
const spread = ([a, b]: Touch[]) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);

/**
 * What the fingers did between two events: how far their middle went and, with two, how much they opened. A finger
 * that arrives or leaves moves nothing, so the photo does not jump.
 */
export function gestureStep(before: Touch[], now: Touch[]): { dx: number; dy: number; scale: number } {
  if (now.length === 0 || before.length !== now.length) return { dx: 0, dy: 0, scale: 1 };
  const from = middle(before);
  const to = middle(now);
  const scale = now.length > 1 && spread(before) > 0 ? spread(now) / spread(before) : 1;
  return { dx: to.x - from.x, dy: to.y - from.y, scale };
}
