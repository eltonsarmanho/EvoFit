import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type ImageStyle, type ViewStyle } from 'react-native';

import { PhotoArt, type PhotoLook } from '@/features/share/components/art/photo/photo-art';
import {
  clampStamp,
  describePhotoArt,
  footerNumbers,
  FRAMES,
  FRAMING,
  INKS,
  PHOTO_STYLES,
  photoBox,
  photoLines,
  shortShareDate,
  stampRing,
  stampSpots,
  STAMP_SIZE,
  STAMPS,
  weekdayName,
  type Framing,
  type PhotoStyle,
} from '@/features/share/domain/photo';
import { FORMATS, type ShareData, type ShareFormat } from '@/features/share/domain/share-data';
import { palette } from '@/theme/tokens';

import { bare, free, watched, workout } from './fixtures';

const photo = { uri: 'file:///cache/p.jpg', width: 1000, height: 2000 };
const look: PhotoLook = { stamp: 0, ink: 0, frame: 0, stampAt: { x: 252, y: 448 } };

type Extra = { showName?: boolean; showWatch?: boolean; framing?: Framing; look?: PhotoLook };

const art = (data: ShareData, style: PhotoStyle, format: ShareFormat, extra: Extra = {}) => (
  <PhotoArt
    data={data}
    photo={photo}
    framing={extra.framing ?? FRAMING}
    style={style}
    format={format}
    width={360}
    showName={extra.showName ?? true}
    showWatch={extra.showWatch ?? true}
    phrase="Treino pago."
    look={extra.look ?? look}
  />
);

/** Every word drawn, the ones inside the SVG of the stamp too. */
const drawn = () => JSON.stringify(screen.toJSON());
const label = () => screen.getByRole('image').props.accessibilityLabel as string;
const flat = <T,>(testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style) as T;

const variants = PHOTO_STYLES.flatMap((style) => FORMATS.map((format) => [style.id, format.id] as const));

describe.each(variants)('%s in %s', (style, format) => {
  it('SHARE-30, SHARE-14, SHARE-35: draws the photo, the logo, the date and the first name', async () => {
    await render(art(workout, style, format));

    expect(screen.getByTestId(`photo-art-${style}-${format}`).props.style).toMatchObject({ width: 360, height: format === 'story' ? 640 : 360 });
    expect(screen.getByTestId('art-photo').props.source).toEqual({ uri: photo.uri });
    expect(screen.getByTestId(/^art-logo-/)).toBeTruthy();
    expect(drawn()).toMatch(/16 DEZ 2026/);
    expect(drawn()).toMatch(/marina/i);
    expect(drawn()).not.toMatch(/souza/i);
    expect(drawn()).toMatch(/7 exerc[íi]cios|"exercícios"/i);
  });

  it('SHARE-15: never draws or says the watch, a heart rate or a load', async () => {
    await render(art(watched, style, format));

    expect(drawn()).toMatch(/386/);
    expect(`${drawn()} ${label()}`).not.toMatch(/rel[óo]gio|garmin|polar|bpm|\d ?kg/i);
  });

  it('SHARE-11, SHARE-23: leaves out what the student hid, on the art and in its description', async () => {
    await render(art(watched, style, format, { showName: false, showWatch: false }));

    expect(`${drawn()} ${label()}`).not.toMatch(/marina|kcal|zona|minutos/i);
  });

  it('SHARE-19: says it is the photo, the style and the date', async () => {
    await render(art(workout, style, format));

    const name = PHOTO_STYLES.find((option) => option.id === style)!.label;
    expect(label()).toContain(`Sua foto com a arte do treino concluído da EvoFit, estilo ${name}`);
    expect(label()).toContain('16 de dezembro de 2026');
    expect(label()).toContain('Marina');
  });

  it('SHARE-18: shows only the main items of a long name', async () => {
    const long = 'Costas, bíceps, abdômen, lombar, antebraço e alongamento';
    await render(art({ ...workout, trainingName: long }, style, format));

    expect(`${drawn()} ${label()}`).not.toMatch(/antebra/i);
    // The stamp carries no training name.
    if (style !== 'stamp') expect(`${drawn()} ${label()}`).toMatch(/costas, bíceps, abdômen \+3/i);
  });
});

describe.each(PHOTO_STYLES.map((style) => style.id))('%s in story', (style) => {
  it('keeps what matters clear of the covered bands', async () => {
    await render(art(watched, style, 'story'));

    expect(flat<ViewStyle>('art-bottom').bottom).toBeGreaterThanOrEqual(71);
    // The stamp has its own limits (SHARE-33) and no block at the top.
    if (style !== 'stamp') expect(flat<ViewStyle>('art-top').top).toBeGreaterThanOrEqual(58);
  });
});

describe('the photo on the art', () => {
  it('SHARE-35: writes the zone of the watch on the styles with numbers', async () => {
    for (const style of ['footer', 'cover', 'frame'] as const) {
      const view = await render(art(watched, style, 'story'));
      // A text on the art, not the description, which says the zone too.
      expect(screen.getByText(/zona 3/i)).toBeTruthy();
      await view.unmount();
    }
  });

  it.each(['story', 'feed'] as const)('SHARE-30: keeps the photo of the Moldura inside its window, in %s', async (format) => {
    await render(art(workout, 'frame', format));

    expect(flat<ViewStyle>('art-photo-box')).toMatchObject(photoBox('frame', format));
  });

  it('SHARE-31: fills the art and follows the framing', async () => {
    const view = await render(art(workout, 'footer', 'story'));
    // 1000 × 2000 over 360 × 640: 360 wide, 720 tall, centred.
    expect(flat<ImageStyle>('art-photo')).toMatchObject({ left: 0, top: -40, width: 360, height: 720 });

    await view.rerender(art(workout, 'footer', 'story', { framing: { zoom: 2, x: 0, y: 1 } }));
    expect(flat<ImageStyle>('art-photo')).toMatchObject({ left: 0, top: -800, width: 720, height: 1440 });
  });

  it('SHARE-34: paints the Moldura in the three colours, the logo readable on the blue one', async () => {
    const view = await render(art(workout, 'frame', 'story'));
    expect(flat<ViewStyle>('art-ground').backgroundColor).toBe(FRAMES[0].ground);
    expect(screen.getByTestId('art-brand-label')).toBeTruthy();

    await view.rerender(art(workout, 'frame', 'story', { look: { ...look, frame: 2 } }));
    expect(flat<ViewStyle>('art-ground').backgroundColor).toBe(palette.light.background);
    expect(screen.getByTestId('art-logo-light')).toBeTruthy();
    expect(screen.queryByTestId('art-brand-label')).toBeNull();
  });

  it('SHARE-33: draws the stamp with its words, its ink and where it was left', async () => {
    const view = await render(art(watched, 'stamp', 'story'));
    expect(screen.getByText('TREINO')).toBeTruthy();
    expect(screen.getByText('PAGO')).toBeTruthy();
    expect(flat<ViewStyle>('art-stamp')).toMatchObject({ left: 252 - 82, top: 448 - 82, width: 164 });
    expect(drawn()).toContain('7 EXERCÍCIOS • 386 KCAL');

    await view.rerender(art(watched, 'stamp', 'story', { look: { ...look, stamp: 2, ink: 1, stampAt: { x: 100, y: 200 } } }));
    expect(screen.getByText('DESCULPA').props.style).toEqual(expect.objectContaining({ color: INKS[1].color }));
    expect(flat<ViewStyle>('art-stamp')).toMatchObject({ left: 18, top: 118 });
  });

  it('SHARE-34: writes the phrase on the Capa and the Moldura only', async () => {
    for (const [style, has] of [['cover', true], ['frame', true], ['footer', false], ['stamp', false]] as const) {
      const view = await render(art(workout, style, 'story'));
      expect(screen.queryByText('Treino pago.') !== null).toBe(has);
      await view.unmount();
    }
  });

  it('SHARE-20: names the activities of a free workout, and counts no exercise', async () => {
    for (const style of ['footer', 'cover', 'frame'] as const) {
      const view = await render(art(free, style, 'story'));
      expect(drawn()).toMatch(/corrida · alongamento/i);
      expect(drawn()).not.toMatch(/exerc[íi]cio/i);
      await view.unmount();
    }
  });
});

describe('rules of the photo art', () => {
  it('SHARE-35: the Rodapé gives the watch the place of the loads and the week', () => {
    expect(footerNumbers(workout).map((s) => s.key)).toEqual(['hero', 'sets', 'loads']);
    expect(footerNumbers(watched).map((s) => s.key)).toEqual(['hero', 'sets', 'minutes', 'calories']);
    expect(footerNumbers(bare).map((s) => s.key)).toEqual(['hero']);
  });

  it('SHARE-35: writes the sets once when there is nothing else to tell', () => {
    expect(photoLines({ ...workout, loadIncreases: null, weekPosition: null })).toEqual({
      done: '7 exercícios · 24 séries',
      watch: null,
      extra: null,
    });
  });

  it('SHARE-13: has no line for what does not exist', () => {
    expect(photoLines(workout)).toEqual({ done: '7 exercícios · 24 séries', watch: null, extra: '3 cargas subiram' });
    expect(photoLines(watched)).toEqual({
      done: '7 exercícios · 24 séries',
      watch: '52 minutos · 386 kcal · Zona 3 moderada',
      extra: null,
    });
    expect(photoLines(bare)).toEqual({ done: '1 exercício', watch: null, extra: null });
    expect(photoLines({ ...free, activities: ['A', 'B', 'C', 'D'] }).done).toBe('A · B · C +1');
  });

  it('runs the calories around the stamp, else the sets, else the name of a free workout', () => {
    expect(stampRing(watched)).toEqual({ top: 'EVOFIT • 16 DEZ 2026', bottom: '7 EXERCÍCIOS • 386 KCAL' });
    expect(stampRing(workout).bottom).toBe('7 EXERCÍCIOS • 24 SÉRIES');
    expect(stampRing(free).bottom).toBe('TREINO LIVRE');
  });

  it('writes the dates of the covers', () => {
    expect(shortShareDate('2026-12-16')).toBe('16 DEZ 2026');
    expect(shortShareDate('2026-03-01')).toBe('1 MAR 2026');
    expect(weekdayName('2026-12-16')).toBe('QUARTA-FEIRA');
    expect(weekdayName('2026-12-13')).toBe('DOMINGO');
  });

  it.each(['story', 'feed'] as const)('SHARE-33: never lets the stamp leave the art or enter a covered band, in %s', (format) => {
    const height = format === 'story' ? 640 : 360;
    const [top, bottom] = format === 'story' ? [58, 569] : [0, height];
    const half = STAMP_SIZE[format] / 2;

    for (const point of [{ x: -999, y: -999 }, { x: 999, y: 999 }, ...stampSpots(format)]) {
      const at = clampStamp(format, point);
      expect(at.x - half).toBeGreaterThanOrEqual(0);
      expect(at.x + half).toBeLessThanOrEqual(360);
      expect(at.y - half).toBeGreaterThanOrEqual(top);
      expect(at.y + half).toBeLessThanOrEqual(bottom);
    }
    expect(stampSpots(format).map((spot) => clampStamp(format, spot))).toEqual(stampSpots(format));
    expect(new Set(stampSpots(format).map((s) => `${s.x},${s.y}`)).size).toBe(4);
  });

  it('SHARE-19: describes each style by what it draws', () => {
    const say = (style: PhotoStyle, data: ShareData = watched) =>
      describePhotoArt(data, { style, format: 'story', name: 'Marina', phrase: 'Treino pago.', stamp: 1 }).replace(/^.*estilo [^,]+, /, '');
    const day = '16 de dezembro de 2026';
    const done = '7 exercícios · 24 séries';
    const measured = '52 minutos · 386 kcal · Zona 3 moderada';

    expect(say('footer')).toBe(`Peito e tríceps, ${day}, 7 exercícios, 24 séries, 52 minutos, 386 kcal, Zona 3 moderada, Marina`);
    expect(say('stamp')).toBe(`${STAMPS[1].join(' ')}, ${day}, 7 exercícios, 386 kcal, Marina`);
    expect(say('cover')).toBe(`Treino pago, Peito e tríceps, ${day}, ${done}, ${measured}, Marina`);
    expect(say('cover', workout)).toBe(`Treino pago, Peito e tríceps, ${day}, ${done}, 3 cargas subiram, Marina`);
    expect(say('frame', workout)).toBe(`Treino pago, Peito e tríceps, ${day}, ${done}, Marina`);
  });
});
