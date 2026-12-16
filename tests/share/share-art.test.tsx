import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import { ShareArt } from '@/features/share/components/art/share-art';
import { FORMATS, MODELS, type ShareData, type ShareFormat, type ShareModel } from '@/features/share/domain/share-data';

import { free, watched, workout } from './fixtures';

const art = (data: ShareData, model: ShareModel, format: ShareFormat, showWatch = true) => (
  <ShareArt data={data} model={model} format={format} width={360} showName showWatch={showWatch} phrase="Treino pago." />
);

const variants = MODELS.flatMap((model) => FORMATS.map((format) => [model.id, format.id] as const));

describe.each(variants)('%s in %s', (model, format) => {
  it('SHARE-04, SHARE-14: draws the official logo at the size of the format', async () => {
    await render(art(workout, model, format));

    const picture = screen.getByTestId(`share-art-${model}-${format}`);
    expect(picture.props.style).toMatchObject({ width: 360, height: format === 'story' ? 640 : 360 });
    expect(screen.getByTestId(/^art-logo-/)).toBeTruthy();
    expect(screen.getByText('Marina')).toBeTruthy();
    expect(screen.queryByText(/Souza/)).toBeNull();
  });

  it('SHARE-15, SHARE-21: shows minutes, kcal and zone, without the watch name or a heart rate', async () => {
    await render(art(watched, model, format));

    for (const text of ['52', 'minutos', '386', 'kcal', 'Zona 3', 'moderada']) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.queryByText(/rel[óo]gio|garmin|polar|bpm/i)).toBeNull();
    expect(screen.getByRole('image').props.accessibilityLabel).not.toMatch(/rel[óo]gio|garmin|polar|bpm/i);
  });

  it('SHARE-23, SHARE-24: has no watch block without the data or with it turned off', async () => {
    const view = await render(art(workout, model, format));
    expect(screen.queryByText('kcal')).toBeNull();

    await view.rerender(art(watched, model, format, false));
    expect(screen.queryByText('kcal')).toBeNull();
    expect(screen.queryByText('Zona 3')).toBeNull();
  });

  it('SHARE-20: draws a free workout without an exercise count', async () => {
    await render(art(free, model, format));

    expect(screen.getByText('Treino Livre')).toBeTruthy();
    expect(screen.queryByText(/exerc[íi]cio/)).toBeNull();
    expect(screen.getByText('Corrida · Alongamento')).toBeTruthy();
  });

  // The sizes differ with and without the watch, so both are checked.
  it.each([
    ['without the watch', workout],
    ['with the watch', watched],
  ])('SHARE-18: gives a long training name a smaller title, never cut, %s', async (_, data) => {
    const long = 'Costas, bíceps e abdômen com alongamento final';
    const longest = 'Costas, bíceps e abdômen '.repeat(11).slice(0, 255);
    const size = (name: string) => (StyleSheet.flatten(screen.getByText(name).props.style) as TextStyle).fontSize!;
    const view = await render(art(data, model, format));
    const normal = size(data.trainingName);

    await view.rerender(art({ ...data, trainingName: long }, model, format));
    const middle = size(long);
    expect(middle).toBeLessThan(normal);
    expect(screen.getByText(long).props.numberOfLines).toBeUndefined();

    await view.rerender(art({ ...data, trainingName: longest }, model, format));
    expect(size(longest)).toBeLessThan(middle);
  });
});

// The social networks cover 9% at the top and 11% at the bottom of a story: 58 and 71 of the 640 of the canvas.
describe.each(MODELS.map((model) => model.id))('%s in story', (model) => {
  const padding = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style) as ViewStyle;

  it.each([
    ['without the watch', workout],
    ['with the watch', watched],
  ])('keeps the logo and the name clear of the covered bands %s', async (_, data) => {
    await render(art(data, model, 'story'));

    const [top, bottom] = model === 'achievement' ? ['art-top', 'art-bottom'] : ['art-page', 'art-page'];
    expect(padding(top).paddingTop).toBeGreaterThanOrEqual(58);
    expect(padding(bottom).paddingBottom).toBeGreaterThanOrEqual(71);
  });
});

describe('Performance', () => {
  it.each([
    ['without the watch', workout],
    ['with the watch', watched],
  ])('SHARE-18: shrinks the big number of a story for a long name, %s', async (_, data) => {
    const size = () => (StyleSheet.flatten(screen.getByText('7').props.style) as TextStyle).fontSize!;
    const view = await render(art(data, 'performance', 'story'));
    const normal = size();

    await view.rerender(art({ ...data, trainingName: 'Costas, bíceps e abdômen com alongamento final' }, 'performance', 'story'));

    expect(size()).toBeLessThan(normal);
  });

  // A second row of numbers pushes the name of the student into the covered band of the story.
  it('keeps the three numbers of a story in one row', async () => {
    await render(art(workout, 'performance', 'story'));
    const tile = (label: string) => StyleSheet.flatten(screen.getByText(label).parent!.props.style) as ViewStyle;

    for (const label of ['séries', 'cargas subiram', 'treino da semana']) expect(tile(label).flexBasis).toBe(0);
  });

  it.each(['story', 'feed'] as const)('lists the muscle groups of the workout in %s', async (format) => {
    await render(art(workout, 'performance', format));

    expect(screen.getByText('Peito · Tríceps · Ombros')).toBeTruthy();
  });

  it.each(['story', 'feed'] as const)('lists the activities of a free workout in %s', async (format) => {
    await render(art(free, 'performance', format));

    expect(screen.getByText('Corrida · Alongamento')).toBeTruthy();
  });
});
